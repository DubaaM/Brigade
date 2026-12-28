import { Redirect } from 'expo-router';
import { useState } from 'react';
import AuthForm from '../components/AuthForm';
import ScreenBackground from '../components/ScreenBackground';
import SessionStatusScreen from '../components/SessionStatusScreen';
import { useSession } from '../hooks/AuthProvider';

export default function HomeScreen() {
  const session = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  if (session.status === 'ready') return <Redirect href="/(tabs)/calendar" />;
  if (session.status !== 'signedOut') return <SessionStatusScreen state={session} />;

  return (
    <ScreenBackground>
      <AuthForm email={email} password={password} setEmail={setEmail} setPassword={setPassword} />
    </ScreenBackground>
  );
}
