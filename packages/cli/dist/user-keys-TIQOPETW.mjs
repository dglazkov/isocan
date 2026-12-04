import { createRequire as __isocanCreateRequire } from "node:module";
const require = __isocanCreateRequire(import.meta.url);
import {
  makeCtx,
  printJson,
  printTable
} from "./chunk-3PV34CSD.mjs";
import "./chunk-SW7R7OKA.mjs";
import "./chunk-56WCPGE4.mjs";
import "./chunk-4NCCY7HN.mjs";
import "./chunk-P4JIX2QW.mjs";
import "./chunk-BR26K5XK.mjs";
import "./chunk-2RSJFP7S.mjs";
import "./chunk-WJENONKO.mjs";
import "./chunk-HHOFM2RG.mjs";
import "./chunk-4RQBBBAC.mjs";
import "./chunk-U4ZPMZI4.mjs";
import "./chunk-XFLHEMLN.mjs";
import "./chunk-62S3VUCJ.mjs";
import "./chunk-236HKTFA.mjs";
import "./chunk-VYWK2R7B.mjs";
import "./chunk-W6L3MGRM.mjs";
import "./chunk-FDPI33OU.mjs";
import "./chunk-PKQBK4R5.mjs";
import "./chunk-BHEEXSKZ.mjs";
import {
  ApiError
} from "./chunk-BGD6QDP2.mjs";
import "./chunk-5NDVMWWX.mjs";
import "./chunk-GUY4UN4O.mjs";
import "./chunk-K4TDP4L5.mjs";
import "./chunk-XQT7HWLH.mjs";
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
