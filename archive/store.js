import {collection, deleteDoc, doc, getDocs, onSnapshot, query, runTransaction, serverTimestamp, setDoc, updateDoc, where} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {referenceFiles} from './catalog.js';

export function archiveStore(db, uid) {
  const files = collection(db, 'archive');
  const favorites = collection(db, 'users', uid, 'archiveFavorites');
  const scoped = (field, value) => query(files, where(field, '==', value));
  const rows = snap => snap.docs.map(d => ({...d.data(), id:d.id}));
  return {
    listen(scope, receive, failed) {
      const target = {catalog:scoped('status','published'), mine:scoped('authorID',uid),
        queue:scoped('status','pending'), favorites}[scope];
      return onSnapshot(target, {includeMetadataChanges:scope==='catalog'}, s => receive(rows(s), !s.metadata.fromCache), failed);
    },
    newId() { return doc(files).id; },
    submit(id, data) {
      return setDoc(doc(files,id), {...data, authorID:uid, createdAt:serverTimestamp(), status:'pending', grade:'reported'});
    },
    review(id, status, grade, reason) {
      return updateDoc(doc(files,id), {status,grade,reason,reviewedAt:serverTimestamp()});
    },
    async favorite(id, save) {
      const ref = doc(favorites,id);
      await runTransaction(db, async tx => {
        const previous = await tx.get(ref);
        if (save && !previous.exists()) tx.set(ref,{savedAt:serverTimestamp()});
        if (!save && previous.exists()) tx.delete(ref);
      });
    },
    async installReferences() {
      const refs = referenceFiles.map(r => doc(files,r.id));
      return runTransaction(db, async tx => {
        const previous = await Promise.all(refs.map(ref => tx.get(ref)));
        let added = 0;
        previous.forEach((s,i) => {
          if (s.exists()) return;
          const {art,id,...record} = referenceFiles[i];
          tx.set(refs[i], {...record,authorID:'archive-desk',createdAt:serverTimestamp()});
          added++;
        });
        return added;
      });
    },
    async discussions(id) {
      return rows(await getDocs(query(collection(db,'threads'),where('archiveId','==',id))));
    }
  };
}

export async function removeArchiveData(db, uid) {
  const owned = query(collection(db,'archive'),where('authorID','==',uid));
  for (const ref of [owned, collection(db,'users',uid,'archiveFavorites')]) {
    const snap = await getDocs(ref);
    for (const item of snap.docs) await deleteDoc(item.ref);
  }
}
