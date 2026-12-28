import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { logIn, register } from '../services/auth';
import { useTheme } from '../theme/ThemeProvider';
import AppButton from './AppButton';
import AppearanceControl from './AppearanceControl';
import AppInput from './AppInput';
import GlassCard from './GlassCard';

type Props = {
  email: string;
  password: string;
  setEmail: (email: string) => void;
  setPassword: (password: string) => void;
};

export default function AuthForm({ email, password, setEmail, setPassword }: Props) {
  const { colors } = useTheme();
  const run = async (action: (email: string, password: string) => Promise<void>) => {
    try {
      await action(email.trim(), password);
    } catch (error: unknown) {
      Alert.alert('Error', error instanceof Error ? error.message : 'An unexpected error occurred.');
    }
  };

  return (
    <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.heading}>
          <Text className="text-xs font-bold" style={{ color: colors.accent }}>BRIGADE</Text>
          <Text style={[styles.title, { color: colors.text }]}>Find your next shift.</Text>
          <Text style={[styles.subtitle, { color: colors.muted }]}>Sign in to manage your shifts and applications.</Text>
        </View>
        <GlassCard>
          <Text style={[styles.cardTitle, { color: colors.text }]}>Welcome</Text>
          <AppInput label="Email" placeholder="you@example.com" value={email}
            onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
          <AppInput label="Password" placeholder="Password" value={password}
            onChangeText={setPassword} secureTextEntry />
          <View style={styles.buttons}>
            <AppButton title="Log in" onPress={() => { void run(logIn); }} />
            <AppButton title="Register" variant="secondary" onPress={() => { void run(register); }} />
          </View>
        </GlassCard>
        <AppearanceControl />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  buttons: { gap: 10 },
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 22, paddingVertical: 24, gap: 20 },
  heading: { gap: 8 },
  title: { fontSize: 30, lineHeight: 36, fontWeight: '700' },
  subtitle: { fontSize: 15, lineHeight: 22 },
  cardTitle: { fontSize: 19, fontWeight: '700' },
});
