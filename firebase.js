```javascript
import { initializeApp } from 'firebase/app';
import { getDatabase, ref, set, get, remove, onValue, update } from 'firebase/database';

// ⚠️ REMPLACE CECI PAR TA CONFIG FIREBASE
const firebaseConfig = {
  apiKey: "AIzaSyCNy_J0B7K6yBPAPwywDgqz9T6zXjYegAw",
  authDomain: "gang-portal.firebaseapp.com",
  databaseURL: "https://gang-portal-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "gang-portal",
  storageBucket: "gang-portal.firebasestorage.app",
  messagingSenderId: "703417995068",
  appId: "1:703417995068:web:c0419b10d12a7cdd575839",
  measurementId: "G-WV0FJ0VBYC"
};

// Initialiser Firebase
const app = initializeApp(firebaseConfig);
const database = getDatabase(app);

// Fonctions pour sauvegarder
export const saveData = async (path, data) => {
  try {
    await set(ref(database, path), data);
    console.log('✅ Données sauvegardées:', path);
  } catch (error) {
    console.error('❌ Erreur sauvegarde:', error);
  }
};

// Charger les données
export const loadData = async (path) => {
  try {
    const snapshot = await get(ref(database, path));
    return snapshot.val() || null;
  } catch (error) {
    console.error('❌ Erreur chargement:', error);
    return null;
  }
};

// Écoute les changements en temps réel
export const watchData = (path, callback) => {
  const unsubscribe = onValue(ref(database, path), (snapshot) => {
    callback(snapshot.val());
  });
  return unsubscribe;
};

// Supprimer des données
export const deleteData = async (path) => {
  try {
    await remove(ref(database, path));
    console.log('✅ Données supprimées:', path);
  } catch (error) {
    console.error('❌ Erreur suppression:', error);
  }
};

// Mettre à jour des données
export const updateData = async (path, data) => {
  try {
    await update(ref(database, path), data);
    console.log('✅ Données mises à jour:', path);
  } catch (error) {
    console.error('❌ Erreur mise à jour:', error);
  }
};
```