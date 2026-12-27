import { RpcError, type FakeSupabase, type Row } from "./fakeSupabase";

/** save_stay_rooms, as the database does it: rooms are added or changed, and
 *  each one's beds become the ones given. */
export function handleStayRooms(supabase: FakeSupabase) {
  supabase.rpcHandlers.save_stay_rooms = ({ p_room_block_id, p_rooms }) => {
    const { tables } = supabase;
    const stay = tables.room_blocks.find((r) => r.id === p_room_block_id);
    if (!stay) throw new RpcError(409, "23503", "stay_gone");
    for (const { beds, ...room } of p_rooms as (Row & { beds: Row[] })[]) {
      const row = { ...room, room_block_id: stay.id, wedding_id: stay.wedding_id, created_at: "2026-01-01T00:00:00Z" };
      const old = tables.stay_rooms.find((r) => r.id === room.id);
      if (old) Object.assign(old, row);
      else tables.stay_rooms.push(row);
      tables.stay_beds = [
        ...tables.stay_beds.filter((b) => b.room_id !== room.id),
        ...beds.map((b, i) => ({ ...b, room_id: room.id, wedding_id: stay.wedding_id, sort_order: i + 1, created_at: "2026-01-01T00:00:00Z" })),
      ];
      for (const g of tables.guests) {
        if (g.stay_room_id === room.id && !beds.some((b) => b.id === g.stay_bed_id)) g.stay_bed_id = null;
      }
    }
  };
}
