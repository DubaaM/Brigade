import { initializeApp } from 'firebase/app';
// @ts-ignore: the React Native persistence export is missing from these types.
import { initializeAuth, getReactNativePersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';

const firebaseConfig = {
    apiKey: "AIzaSyDgFlUEfOi7PybLEOUt0-kyeOY5sYEeJ8Y",
    authDomain: "brigade-b0f22.firebaseapp.com",
    projectId: "brigade-b0f22",
    storageBucket: "brigade-b0f22.firebasestorage.app",
    messagingSenderId: "929887621362",
    appId: "1:929887621362:web:8873dfeca5c41db3f0006b",
    measurementId: "G-9FVV36WC08"
  };

const app = initializeApp(firebaseConfig);

export const auth = initializeAuth(app, {
  persistence: getReactNativePersistence(AsyncStorage),
});
export const db = getFirestore(app);