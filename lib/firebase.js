// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, User } from "firebase/auth";
//import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBjS2-O2Ih1IyoyqAemAA5V6CW2B_6chRE",
  authDomain: "supply-chain-382719.firebaseapp.com",
  projectId: "supply-chain-382719",
  storageBucket: "supply-chain-382719.firebasestorage.app",
  messagingSenderId: "946259758497",
  appId: "1:946259758497:web:f879b1dc0bb9b79842cfe0",
  measurementId: "G-H4NRQLPJ20"
};
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const provider = new GoogleAuthProvider();

export { auth, provider, signInWithPopup, signOut, User };



