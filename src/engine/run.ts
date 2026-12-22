import { makePlayer } from "./player";
import { makeStage } from "./stage";
import { makeWays } from "./ways";

/** The player as this site runs it. An exported tour carries its own copy, made from the same text. */
export const player = makePlayer(makeStage(), makeWays());
