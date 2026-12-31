import type { APIRoute } from "astro";
import { games } from "../../../lib/catalog";

export const prerender = true;

export const GET: APIRoute = () => {
  const game = games.find(({ id }) => id === "memoria");
  if (!game || game.steamAppId !== 243200) {
    throw new Error("Missing Memoria catalog record for Steam 243200");
  }
  return Response.json(game);
};
