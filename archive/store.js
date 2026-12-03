import {collection, deleteDoc, deleteField, doc, getDocs, onSnapshot, query, runTransaction, serverTimestamp, setDoc, where} from 'https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js';
import {referenceFiles} from './catalog.js';

export function archiveStore(db, uid) {
  const files = collection(db, 'archive');
  const favorites = collection(db, 'users', uid, 'archiveFavorites');
  const scoped = (field, value) => query(files, where(field, '==', value));
  const rows = snap => snap.docs.map(d => ({...d.data(), id:d.id}));
  function updateVersion(file, changes) {
    const ref = doc(files, file.id);
    return runTransaction(db, async tx => {
      const current = (await tx.get(ref)).data();
      const sameRevision = current?.updatedAt ? !!file.updatedAt && current.updatedAt.isEqual(file.updatedAt) : !file.updatedAt;
      if (!current || current.status !== file.status || !sameRevision) {
        throw new Error('This file has changed. Close this form and open the current version.');
      }
      tx.update(ref, changes);
    });
  }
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
    revise(file, data) {
      return updateVersion(file, {...data, status:'pending', grade:'reported', updatedAt:serverTimestamp(),
        reason:deleteField(), reviewedAt:deleteField()});
    },
    review(file, status, grade, reason) {
      return updateVersion(file, {status,grade,reason,reviewedAt:serverTimestamp()});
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
