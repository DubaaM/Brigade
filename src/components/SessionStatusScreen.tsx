import { Alert, StyleSheet, Text, View } from 'react-native';
import type { AuthState } from '../hooks/useAuth';
import { logOut } from '../services/auth';
import { useTheme } from '../theme/ThemeProvider';
import AppButton from './AppButton';
import ScreenBackground from './ScreenBackground';

export default function SessionStatusScreen({ state }: {
  state: Extract<AuthState, { status: 'loading' | 'error' }>;
}) {
  const { colors } = useTheme();
  return (
    <ScreenBackground>
      <View style={styles.content}>
        <Text accessibilityRole={state.status === 'error' ? 'alert' : 'text'}
          style={{ color: colors.text }}>
          {state.status === 'loading' ? 'Loading your account...' : state.message}
        </Text>
        {state.status === 'error' && (
          <AppButton title="Log out" variant="secondary" onPress={() => {
            logOut().catch((error: unknown) => {
              Alert.alert('Error', error instanceof Error ? error.message : 'Could not log out.');
            });
          }} />
        )}
      </View>
    </ScreenBackground>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, justifyContent: 'center', padding: 24, gap: 16 },
});
