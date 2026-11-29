// Configuração pública do cliente Firebase Web do projeto Click Door O.S.
// Conecta exatamente ao mesmo projeto Firebase e banco Firestore do aplicativo Android.
// Caso registre um App Web separado no Console do Firebase, você pode atualizar apiKey/appId aqui
// ou pelo botão "Configurar Firebase" na tela de login.

const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "AIzaSyC59-hYteMaswFQKS5c_ww5EafmH_RWQac",
  authDomain: "gen-lang-client-0009078877.firebaseapp.com",
  projectId: "gen-lang-client-0009078877",
  storageBucket: "gen-lang-client-0009078877.firebasestorage.app",
  messagingSenderId: "1081575101030",
  appId: "1:1081575101030:web:clickdoor-desktop-admin"
};

export const FIRESTORE_DATABASE_ID =
  "ai-studio-android-clickdoo-e16d6b58-b6b6-4092-b120-03eff1292ff7";

export const MASTER_ADMIN_EMAILS = [
  "clickdoor69@gmail.com",
  "iopimenta7@gmail.com"
];

export const LATEST_APK_URL =
  "https://github.com/iopimenta7-netizen/ClickDoor_OS_app/releases/latest/download/ClickDoor_OS.apk";

const STORAGE_KEY = "clickdoor_desktop_firebase_override";

export function getFirebaseConfig() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed && parsed.apiKey && parsed.projectId) {
        return { ...DEFAULT_FIREBASE_CONFIG, ...parsed };
      }
    }
  } catch {
    // fallback to default
  }
  return { ...DEFAULT_FIREBASE_CONFIG };
}

export function saveFirebaseConfigOverride(cfg) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
}

export function clearFirebaseConfigOverride() {
  localStorage.removeItem(STORAGE_KEY);
}
