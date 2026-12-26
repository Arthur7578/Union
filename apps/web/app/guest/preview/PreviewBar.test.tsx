// @vitest-environment jsdom

import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { GuestPaper } from "@union/shared";
import { LocaleProvider } from "@/lib/i18n/client";

vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn(), replace: vi.fn() }) }));

import { PreviewBar } from "./PreviewBar";

afterEach(cleanup);

const bar = (props: Partial<React.ComponentProps<typeof PreviewBar>> = {}) =>
  render(
    <LocaleProvider initialLocale="en">
      <PreviewBar sample={false} note={null} paper={null} {...props} />
    </LocaleProvider>,
  );

describe("the preview's bar", () => {
  it("tells a fictional couple's page from the couple's own", () => {
    bar();
    expect(screen.getByRole("region", { name: "Preview" })).toHaveTextContent("Preview nothing is saved");
    cleanup();
    bar({ sample: true });
    expect(screen.getByRole("region", { name: "Preview" })).toHaveTextContent("Example a fictional couple");
  });

  it("says why guests can't reply, with the way to the dates", () => {
    bar({ note: { text: "replies closed", href: "/guests/forms/f" } });
    expect(screen.getByRole("region", { name: "Preview" })).toHaveTextContent("replies closed");
    expect(screen.getByRole("link", { name: "Edit the dates" })).toHaveAttribute("href", "/guests/forms/f");
  });

  it("switches the paper on trial, and keeps it in the address; only when papers are compared", () => {
    const replace = vi.spyOn(window.history, "replaceState");
    const onChange = vi.fn<(paper: GuestPaper) => void>();
    bar({ paper: { value: "grain", onChange } });
    const papers = within(screen.getByRole("group", { name: "Paper (on trial)" }));
    expect(papers.getAllByRole("button").map((b) => b.textContent)).toEqual(["Fine grain", "Cotton board", "Cotton cards"]);
    expect(papers.getByRole("button", { name: "Fine grain" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(papers.getByRole("button", { name: "Fine grain" }));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(papers.getByRole("button", { name: "Cotton board" }));
    expect(onChange).toHaveBeenCalledWith("cotton");
    expect(String(replace.mock.calls.at(-1)?.[2])).toMatch(/[?&]paper=cotton\b/);
    replace.mockRestore();
    cleanup();
    bar();
    expect(screen.queryByRole("group", { name: "Paper (on trial)" })).not.toBeInTheDocument();
  });
});
