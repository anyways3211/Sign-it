
import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import {
  getAuth,
  signInAnonymously
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  getDatabase
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyDVmT0cacCF65c-9k5Gmadh9YTzmjmXMQU",
  authDomain: "sign-it-dfb02.firebaseapp.com",
  databaseURL: "https://sign-it-dfb02-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "sign-it-dfb02",
  storageBucket: "sign-it-dfb02.firebasestorage.app",
  messagingSenderId: "997366473599",
  appId: "1:997366473599:web:b389e29e1f9031f9a4704a"
};

// Start Firebase.
const app = initializeApp(firebaseConfig);

// Set up anonymous player authentication.
const auth = getAuth(app);

// Connect to the database.
const database = getDatabase(app);

// Sign in players anonymously.
const authenticationReady = signInAnonymously(auth);
authenticationReady
  .then(() => {
    console.log("SIGN IT: Firebase connected successfully!");
    console.log("Player ID:", auth.currentUser.uid);
  })
  .catch(error => {
    console.error("SIGN IT: Firebase connection failed:", error);
  });
export {
  app,
  auth,
  database,
  authenticationReady
};
