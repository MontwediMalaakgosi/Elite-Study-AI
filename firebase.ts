import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getAnalytics } from "firebase/analytics";

const firebaseConfig = {
  apiKey: "AIzaSyDABHZ_4OAl_i3NIb15Y-wr3Eo3XvdnlpQ",
  authDomain: "elite-study-ai.firebaseapp.com",
  projectId: "elite-study-ai",
  storageBucket: "elite-study-ai.firebasestorage.app",
  messagingSenderId: "107184031854",
  appId: "1:107184031854:web:693e5fd14f580ebfa77e7f",
  measurementId: "G-ZFKQ37HK1F"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

// Initialize Services
export const auth = getAuth(app);
export const firestore = getFirestore(app);
export const analytics = getAnalytics(app);
