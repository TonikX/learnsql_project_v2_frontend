// Web Locks requires HTTPS. IndexedDB read/write transactions also serialize
// across tabs, including on an HTTP development/test server.
async function openLockDatabase(): Promise<IDBDatabase> {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open('learnsql-auth-coordination', 1)
        request.onupgradeneeded = () => request.result.createObjectStore('locks')
        request.onerror = () => reject(request.error)
        request.onsuccess = () => resolve(request.result)
    })
}

function lease(database: IDBDatabase, owner: string, operation: 'acquire' | 'renew' | 'release'): Promise<boolean> {
    return new Promise((resolve, reject) => {
        const transaction = database.transaction('locks', 'readwrite')
        const store = transaction.objectStore('locks')
        const request = store.get('refresh')
        let owned = false
        request.onsuccess = () => {
            const current = request.result as { owner: string, expires: number } | undefined
            owned = current?.owner === owner || (operation === 'acquire' && (!current || current.expires < Date.now()))
            if (!owned) return
            if (operation === 'release') store.delete('refresh')
            else store.put({ owner, expires: Date.now() + 90_000 }, 'refresh')
        }
        transaction.oncomplete = () => resolve(owned)
        transaction.onabort = () => reject(transaction.error)
        transaction.onerror = () => reject(transaction.error)
    })
}

export async function withRefreshLock<T>(callback: () => Promise<T>): Promise<T> {
    if (typeof navigator !== 'undefined' && navigator.locks) {
        return navigator.locks.request('learnsql-refresh', callback)
    }
    // Non-browser rendering environments have no persistent browser session.
    if (typeof indexedDB === 'undefined') return callback()
    const database = await openLockDatabase()
    const owner = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`
    let heartbeat: ReturnType<typeof setInterval> | undefined
    try {
        while (!await lease(database, owner, 'acquire')) {
            await new Promise(resolve => setTimeout(resolve, 50))
        }
        // Expiration recovers a closed tab; renewal covers slow connections.
        heartbeat = setInterval(() => { void lease(database, owner, 'renew').catch(() => undefined) }, 10_000)
        return await callback()
    } finally {
        if (heartbeat) clearInterval(heartbeat)
        try { await lease(database, owner, 'release') } finally { database.close() }
    }
}
