"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { TaskIdeaKey } from "@union/shared";
import { OptimisticStore, type OptimisticState } from "./optimisticStore";
import { deleteIdeaAnswer, fetchIdeaAnswers, saveIdeaAnswer, type IdeaAnswer } from "./tasksApi";

type AnswerStore = OptimisticStore<"answers", IdeaAnswer[]>;
const EMPTY: OptimisticState<"answers", IdeaAnswer[]> = { answers: null, loadFailed: false, saveFailed: false, refused: 0 };
const stores = new Map<string, AnswerStore>();

function storeFor(weddingId: string): AnswerStore {
  let store = stores.get(weddingId);
  if (!store) stores.set(weddingId, (store = new OptimisticStore("answers", () => fetchIdeaAnswers(weddingId))));
  return store;
}

/** Notes an answer to a suggestion, so it does not come back. Gives the way back. */
export function answerIdea(weddingId: string, store: AnswerStore, idea: TaskIdeaKey, answer: IdeaAnswer["answer"]): () => void {
  const without = (all: IdeaAnswer[]) => all.filter((a) => a.idea !== idea);
  store.change(`answer:${idea}`, (all) => [...without(all), { idea, answer }], () => saveIdeaAnswer(weddingId, { idea, answer }));
  return () => store.change(`forget:${idea}`, without, () => deleteIdeaAnswer(weddingId, idea));
}

const never = () => () => {};

/** What the couple answered to the suggested tasks; null while unknown. */
export function useIdeaAnswers(weddingId: string | undefined) {
  const store = weddingId ? storeFor(weddingId) : null;
  const state = useSyncExternalStore(store?.subscribe ?? never, store?.getState ?? (() => EMPTY), () => EMPTY);
  useEffect(() => {
    void store?.load();
  }, [store]);
  const answer = useMemo(
    () => (weddingId && store ? (idea: TaskIdeaKey, said: IdeaAnswer["answer"]) => answerIdea(weddingId, store, idea, said) : null),
    [weddingId, store],
  );
  return { answers: state.answers, saveFailed: state.saveFailed, retry: store?.retry, answer };
}
