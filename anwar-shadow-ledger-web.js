/* ANWAR WEB SHADOW LEDGER v0.1.0
 * Local, metadata-only integrity journal for shield signals.
 * IndexedDB + non-extractable WebCrypto HMAC key. No network or user content.
 */
(function installAnwarWebShadowLedger(root) {
  'use strict';

  const VERSION = '0.1.0';
  if (root.AnwarWebShadowLedger && root.AnwarWebShadowLedger.version === VERSION) return;

  const DB_NAME = 'anwar-shadow-ledger-v1';
  const DB_VERSION = 1;
  const STORE_STATE = 'state';
  const STORE_EVENTS = 'events';
  const GENESIS = 'ANWAR_SHADOW_LEDGER_GENESIS_V1';
  const MAX_ENTRIES = 4096;
  const EVENT_TYPES = new Set([
    'INPUT_BLOCKED',
    'INPUT_REVIEW',
    'IMPORT_REJECTED',
    'URI_REJECTED',
    'INTEGRITY_REJECTED',
    'STORAGE_CORRUPT'
  ]);
  const COMPONENTS = new Set([
    'WEB_INPUT_GUARD',
    'WEB_EDITOR_SANITIZER',
    'WEB_DOCUMENT_IMPORT',
    'ANDROID_ANOUARX',
    'ANDROID_SHADOW_LEDGER'
  ]);
  const OUTCOMES = new Set(['BLOCKED', 'REVIEW', 'REJECTED', 'CORRUPT']);
  const encoder = new root.TextEncoder();
  let databasePromise = null;
  let queue = Promise.resolve();

  function bytesToBase64(bytes) {
    let binary = '';
    for (let index = 0; index < bytes.length; index++) binary += String.fromCharCode(bytes[index]);
    return root.btoa(binary);
  }

  function base64ToBytes(value) {
    const binary = root.atob(value);
    const bytes = new Uint8Array(binary.length);
    for (let index = 0; index < binary.length; index++) bytes[index] = binary.charCodeAt(index);
    return bytes;
  }

  function openDatabase() {
    if (!root.indexedDB || !root.crypto || !root.crypto.subtle) {
      return Promise.reject(new Error('LOCAL_CRYPTO_UNAVAILABLE'));
    }
    if (databasePromise) return databasePromise;
    databasePromise = new Promise((resolve, reject) => {
      const request = root.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(STORE_STATE)) {
          database.createObjectStore(STORE_STATE, { keyPath: 'id' });
        }
        if (!database.objectStoreNames.contains(STORE_EVENTS)) {
          database.createObjectStore(STORE_EVENTS, { keyPath: 'sequence' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('LOCAL_DATABASE_OPEN_FAILED'));
      request.onblocked = () => reject(new Error('LOCAL_DATABASE_BLOCKED'));
    }).catch(error => {
      databasePromise = null;
      throw error;
    });
    return databasePromise;
  }

  function requestValue(request) {
    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('LOCAL_DATABASE_REQUEST_FAILED'));
    });
  }

  async function readState(database) {
    const transaction = database.transaction(STORE_STATE, 'readonly');
    return requestValue(transaction.objectStore(STORE_STATE).get('ledger'));
  }

  async function readEvents(database) {
    const transaction = database.transaction(STORE_EVENTS, 'readonly');
    return requestValue(transaction.objectStore(STORE_EVENTS).getAll());
  }

  function payloadFor(record) {
    return JSON.stringify({
      version: record.version,
      sequence: record.sequence,
      event: record.event,
      component: record.component,
      outcome: record.outcome,
      at: record.at,
      previousMac: record.previousMac
    });
  }

  async function verifyDatabase(database) {
    const state = await readState(database);
    const events = await readEvents(database);

    if (!state) {
      return {
        status: events.length ? 'CORRUPT' : 'EMPTY',
        entries: events.length,
        lastSequence: 0
      };
    }
    if (!state.key) {
      return { status: 'KEY_MISSING', entries: events.length, lastSequence: state.sequence || 0 };
    }
    if (state.key.extractable !== false ||
        !Number.isSafeInteger(state.sequence) ||
        state.sequence < 0 ||
        typeof state.headMac !== 'string' ||
        events.length > MAX_ENTRIES ||
        state.sequence !== events.length) {
      return { status: 'CORRUPT', entries: events.length, lastSequence: state.sequence || 0 };
    }

    let previousMac = GENESIS;
    for (let index = 0; index < events.length; index++) {
      const record = events[index];
      if (!record ||
          record.version !== 1 ||
          record.sequence !== index + 1 ||
          !EVENT_TYPES.has(record.event) ||
          !COMPONENTS.has(record.component) ||
          !OUTCOMES.has(record.outcome) ||
          !Number.isSafeInteger(record.at) ||
          record.previousMac !== previousMac ||
          typeof record.mac !== 'string') {
        return { status: 'CORRUPT', entries: events.length, lastSequence: state.sequence };
      }
      let valid = false;
      try {
        valid = await root.crypto.subtle.verify(
          { name: 'HMAC' },
          state.key,
          base64ToBytes(record.mac),
          encoder.encode(payloadFor(record))
        );
      } catch (error) {
        return { status: 'CORRUPT', entries: events.length, lastSequence: state.sequence };
      }
      if (!valid) return { status: 'CORRUPT', entries: events.length, lastSequence: state.sequence };
      previousMac = record.mac;
    }

    if (state.headMac !== previousMac) {
      return { status: 'CORRUPT', entries: events.length, lastSequence: state.sequence };
    }
    return { status: 'HEALTHY', entries: events.length, lastSequence: state.sequence };
  }

  async function ensureInitialized(database) {
    const existing = await readState(database);
    if (existing) return { state: existing };

    const oldEvents = await readEvents(database);
    if (oldEvents.length) return { status: 'CORRUPT' };

    const key = await root.crypto.subtle.generateKey(
      { name: 'HMAC', hash: 'SHA-256', length: 256 },
      false,
      ['sign', 'verify']
    );

    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE_STATE, 'readwrite');
      const store = transaction.objectStore(STORE_STATE);
      const request = store.get('ledger');
      let selected = null;
      request.onsuccess = () => {
        if (request.result) {
          selected = request.result;
        } else {
          selected = {
            id: 'ledger',
            version: 1,
            key,
            sequence: 0,
            headMac: GENESIS
          };
          store.add(selected);
        }
      };
      transaction.oncomplete = () => resolve({ state: selected });
      transaction.onerror = () => reject(transaction.error || new Error('LOCAL_DATABASE_INIT_FAILED'));
      transaction.onabort = () => reject(transaction.error || new Error('LOCAL_DATABASE_INIT_ABORTED'));
    });
  }

  async function appendOne(event, component, outcome) {
    const database = await openDatabase();
    const initialized = await ensureInitialized(database);
    if (initialized.status) return { status: initialized.status };

    for (let attempt = 0; attempt < 5; attempt++) {
      const check = await verifyDatabase(database);
      if (check.status !== 'HEALTHY') return check;
      if (check.entries >= MAX_ENTRIES) return { status: 'FULL', entries: check.entries };

      const state = await readState(database);
      if (!state || !state.key) return { status: 'KEY_MISSING' };
      const sequence = state.sequence + 1;
      const record = {
        version: 1,
        sequence,
        event,
        component,
        outcome,
        at: Date.now(),
        previousMac: state.headMac
      };
      const signature = await root.crypto.subtle.sign(
        { name: 'HMAC' },
        state.key,
        encoder.encode(payloadFor(record))
      );
      record.mac = bytesToBase64(new Uint8Array(signature));

      const committed = await new Promise(resolve => {
        const transaction = database.transaction([STORE_STATE, STORE_EVENTS], 'readwrite');
        const states = transaction.objectStore(STORE_STATE);
        const stateRequest = states.get('ledger');
        stateRequest.onsuccess = () => {
          const current = stateRequest.result;
          if (!current ||
              current.sequence !== state.sequence ||
              current.headMac !== state.headMac) {
            try { transaction.abort(); } catch (error) {}
            return;
          }
          transaction.objectStore(STORE_EVENTS).add(record);
          states.put({
            id: 'ledger',
            version: 1,
            key: current.key,
            sequence,
            headMac: record.mac
          });
        };
        transaction.oncomplete = () => resolve(true);
        transaction.onabort = () => resolve(false);
        transaction.onerror = () => resolve(false);
      });

      if (committed) return verifyDatabase(database);
    }
    return { status: 'CONFLICT' };
  }

  function record(event, component, outcome) {
    if (!EVENT_TYPES.has(event) || !COMPONENTS.has(component) || !OUTCOMES.has(outcome)) {
      return Promise.resolve({ status: 'INVALID_EVENT' });
    }
    const operation = () => appendOne(event, component, outcome).catch(() => ({ status: 'UNAVAILABLE' }));
    queue = queue.then(operation, operation);
    return queue;
  }

  async function inspect() {
    try {
      const database = await openDatabase();
      return await verifyDatabase(database);
    } catch (error) {
      return { status: 'UNAVAILABLE', entries: 0, lastSequence: 0 };
    }
  }

  function onSignal(event) {
    const detail = event && event.detail;
    if (!detail || typeof detail !== 'object') return;
    if (detail.kind === 'repeated-exploit-probing') {
      void record('INPUT_BLOCKED', 'WEB_INPUT_GUARD', 'BLOCKED');
    } else if (detail.kind === 'multi-surface-risk-probing') {
      void record('INPUT_REVIEW', 'WEB_INPUT_GUARD', 'REVIEW');
    }
  }

  if (typeof root.addEventListener === 'function') {
    root.addEventListener('anwar-behavior-signal', onSignal, true);
  }

  root.AnwarWebShadowLedger = Object.freeze({
    version: VERSION,
    maxEntries: MAX_ENTRIES,
    inspect,
    record,
    flush: () => queue
  });
})(globalThis);
