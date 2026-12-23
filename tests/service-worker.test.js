import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../sw.js', import.meta.url), 'utf8');

function makeResponse(label) {
  const response = { ok:true, label, cloned:[], clone() { const copy=makeResponse(label); copy.original=this; return copy; } };
  return response;
}

function loadServiceWorker({ fetchImpl, cached = null } = {}) {
  const listeners = {};
  const puts = [];
  const deleted = [];
  const cache = { put: async (key,response) => { puts.push({key,response}); }, addAll: async () => {} };
  const caches = {
    open: async () => cache,
    match: async () => cached,
    keys: async () => ['studysprint-shell-v1','studysprint-shell-v2','studysprint-shell-v3','studysprint-shell-v4','studysprint-shell-v5','studysprint-other','unrelated'],
    delete: async (key) => { deleted.push(key); return true; },
  };
  const self = {
    location: new URL('https://example.test/studysprint/sw.js'),
    addEventListener(type,listener) { listeners[type] = listener; },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  };
  vm.runInNewContext(source, { self, caches, fetch: fetchImpl, URL, Response });
  return { listeners, puts, deleted };
}

async function dispatchFetch(harness, request) {
  let output;
  harness.listeners.fetch({ request, respondWith(promise) { output = promise; } });
  return output;
}

test('SERVICE WORKER REGRESSION C1: online cached assets are revalidated; changed network response wins over stale cache', async () => {
  const cached=makeResponse('old'); const fresh=makeResponse('new');
  let requestedUrl=''; let requestedOptions;
  const harness=loadServiceWorker({ cached, fetchImpl: async (request,options)=> { requestedUrl=request.url; requestedOptions=options; return fresh; } });
  const request={method:'GET',url:'https://example.test/studysprint/js/app.js',mode:'asset'};
  const response=await dispatchFetch(harness,request);
  assert.equal(response,fresh); // Not caches.match-first stale response.
  assert.notEqual(response,cached);
  assert.equal(requestedUrl,request.url);
  assert.equal(requestedOptions.cache,'no-cache');
  assert.equal(harness.puts.length,1);
});

test('SERVICE WORKER REGRESSION C1: offline fetch rejection falls back to cached asset', async () => {
  const cached=makeResponse('cached');
  const harness=loadServiceWorker({ cached, fetchImpl: async ()=> { throw new Error('offline'); } });
  const request={method:'GET',url:'https://example.test/studysprint/css/main.css',mode:'asset'};
  const response=await dispatchFetch(harness,request);
  assert.equal(response,cached);
});

test('SERVICE WORKER REGRESSION C1: non-GET, external, and failure-without-cache requests are safe', async () => {
  let called = false;
  const harness=loadServiceWorker({ cached:null, fetchImpl: async ()=> { called=true; throw new Error('offline'); } });
  const nonGet=await dispatchFetch(harness,{method:'POST',url:'https://example.test/studysprint/js/app.js',mode:'asset'});
  assert.equal(nonGet,undefined);
  assert.equal(called,false); // Non-GET was not respondWith'ed and fetch was not called.
  const external=await dispatchFetch(harness,{method:'GET',url:'https://other.test/app.js',mode:'asset'});
  assert.equal(external,undefined); // External requests are left to the browser, not cached.
  assert.equal(called,false);
  const failed=await dispatchFetch(harness,{method:'GET',url:'https://example.test/studysprint/js/app.js',mode:'asset'});
  assert.equal(called,true);
  assert.equal(failed?.ok,false); // Response.error() safe failure when no cache exists.
});

test('SERVICE WORKER REGRESSION C1: release cache name changed; old studysprint caches cleaned on activate', async () => {
  assert.ok(source.includes("CACHE_NAME = 'studysprint-shell-v5'"));
  assert.ok(!source.includes('CACHE_NAME = \'studysprint-shell-v1\''));
  const harness=loadServiceWorker();
  let activation;
  harness.listeners.activate({waitUntil(promise){activation=promise;}});
  await activation;
  assert.ok(harness.deleted.includes('studysprint-shell-v1'));
  assert.ok(harness.deleted.includes('studysprint-shell-v2'));
  assert.ok(harness.deleted.includes('studysprint-shell-v3'));
  assert.ok(harness.deleted.includes('studysprint-shell-v4'));
  assert.ok(harness.deleted.includes('studysprint-other'));
  assert.ok(!harness.deleted.includes('studysprint-shell-v5'));
  assert.ok(!harness.deleted.includes('unrelated'));
});
