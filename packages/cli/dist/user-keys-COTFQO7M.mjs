import { createRequire as __isocanCreateRequire } from "node:module";
const require = __isocanCreateRequire(import.meta.url);
import {
  makeCtx,
  printJson,
  printTable
} from "./chunk-YQCG5TK2.mjs";
import "./chunk-S7KCSKKE.mjs";
import "./chunk-EWGXCUOF.mjs";
import "./chunk-IBCYM6WM.mjs";
import "./chunk-7A7WQ5MZ.mjs";
import "./chunk-X2WW52IS.mjs";
import "./chunk-BV6XDL5R.mjs";
import "./chunk-6QLRPBTC.mjs";
import "./chunk-JMACKBLQ.mjs";
import "./chunk-DDZEWN3F.mjs";
import "./chunk-U4ZPMZI4.mjs";
import "./chunk-XFLHEMLN.mjs";
import "./chunk-Y27L7MIL.mjs";
import "./chunk-236HKTFA.mjs";
import "./chunk-R6EWU6JE.mjs";
import "./chunk-KDBGI7TC.mjs";
import "./chunk-5GKGYHIT.mjs";
import "./chunk-PKQBK4R5.mjs";
import "./chunk-WUUN7SAH.mjs";
import {
  ApiError
} from "./chunk-4ZGNNSK5.mjs";
import "./chunk-5NDVMWWX.mjs";
import "./chunk-GUY4UN4O.mjs";
import "./chunk-K4TDP4L5.mjs";
import "./chunk-SMGYTQAI.mjs";
import "./chunk-JYOOXWJZ.mjs";

// packages/cli/src/user-keys.ts
async function listMineKeys(cmd) {
  const ctx = await makeCtx(cmd);
  const listing = await ctx.client.listUserKeys();
  if (ctx.json) {
    printJson({ home: ctx.client.base, ...listing });
    return;
  }
  printTable(
    listing.keys.map((row) => ({
      provider: row.provider,
      mine: row.present ? `v${row.version}` : "not set",
      updated: row.updatedAt ? row.updatedAt.slice(0, 10) : "",
      active: row.source
    }))
  );
  console.log(`
home: ${ctx.client.base}`);
}
async function setMineKey(cmd, provider, key) {
  const ctx = await makeCtx(cmd);
  const saved = await ctx.client.setUserKey(provider, key);
  if (ctx.json) {
    printJson(saved);
    return;
  }
  console.log(`${saved.provider}: stored sealed for your account (v${saved.version}, ${saved.credentialRef}) on ${ctx.client.base}`);
}
async function removeMineKey(cmd, provider) {
  const ctx = await makeCtx(cmd);
  let removed;
  try {
    ({ removed } = await ctx.client.deleteUserKey(provider));
  } catch (err) {
    if (err instanceof ApiError && err.status === 404 && err.code === "no-user-key") {
      removed = false;
    } else {
      throw err;
    }
  }
  if (ctx.json) {
    printJson({ provider, removed });
    return;
  }
  console.log(
    removed ? `${provider}: removed per-user key from ${ctx.client.base}` : `${provider}: no stored per-user key on ${ctx.client.base} \u2014 nothing to remove`
  );
}
export {
  listMineKeys,
  removeMineKey,
  setMineKey
};
