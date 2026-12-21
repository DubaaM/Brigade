import { useEffect, useState } from 'react';
import { Alert, Button, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  createUserWithEmailAndPassword, onAuthStateChanged,
  signInWithEmailAndPassword, signOut, User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from './firebase';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [role, setRole] = useState('loading...');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => onAuthStateChanged(auth, setUser), []);

  useEffect(() => {
    setRole('loading...');
    if (!user) return;

    const loadProfile = async () => {
      const ref = doc(db, 'users', user.uid);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        setRole(snap.data().role);
      } else {
        await setDoc(ref, {
          email: user.email,
          role: 'worker',
          createdAt: serverTimestamp(),
        });
        setRole('worker');
      }
    };

    loadProfile().catch((e) => {
      setRole('ERROR: ' + e.message);
    });
  }, [user]);

  const run = async (action: typeof signInWithEmailAndPassword) => {
    try {
      await action(auth, email.trim(), password);
    } catch (e: any) {
      Alert.alert('Error', e.message);
    }
  };

  if (user) {
    return (
      <View style={styles.box}>
        <Text>Logged in: {user.email}</Text>
        <Text>Role: {role}</Text>
        <Button title="Log out" onPress={() => signOut(auth)} />
      </View>
    );
  }

  return (
    <View style={styles.box}>
      <TextInput style={styles.input} placeholder="Email" value={email}
        onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      <TextInput style={styles.input} placeholder="Password" value={password}
        onChangeText={setPassword} secureTextEntry />
      <Button title="Log in" onPress={() => run(signInWithEmailAndPassword)} />
      <Button title="Register" onPress={() => run(createUserWithEmailAndPassword)} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { flex: 1, justifyContent: 'center', padding: 24, gap: 12 },
  input: { borderWidth: 1, borderColor: '#ccc', borderRadius: 8, padding: 12 },
});