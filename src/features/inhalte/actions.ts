"use server";

import { editorPB } from "@/features/auth/admin-auth";

export async function anzahlKontakte(id: string) {
  const pb = await editorPB();
  if (!/^[a-z0-9]{15}$/.test(id)) throw new Error("Ungültige Gruppe");
  const { totalItems } = await pb.collection("kontakte").getList(1, 1, {
    filter: pb.filter("gruppe = {:id}", { id }), fields: "id",
  });
  return totalItems;
}
