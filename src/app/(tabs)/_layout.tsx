import Ionicons from '@expo/vector-icons/Ionicons';
import { Redirect, Tabs } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import SessionStatusScreen from '../../components/SessionStatusScreen';
import { useSession } from '../../hooks/AuthProvider';
import { ShiftDataProvider } from '../../hooks/ShiftDataProvider';
import { useTheme } from '../../theme/ThemeProvider';

function TabIcon({ focused, active, inactive }: {
  focused: boolean;
  active: React.ComponentProps<typeof Ionicons>['name'];
  inactive: React.ComponentProps<typeof Ionicons>['name'];
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.icon, focused && { backgroundColor: colors.accentSurface }]}>
      <Ionicons name={focused ? active : inactive} color={focused ? colors.accent : colors.muted} size={22} />
    </View>
  );
}

export default function TabLayout() {
  const session = useSession();
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();

  if (session.status === 'signedOut') return <Redirect href="/" />;
  if (session.status !== 'ready') return <SessionStatusScreen state={session} />;

  return (
    <ShiftDataProvider userId={session.user.uid} role={session.role}>
    <Tabs screenOptions={{
      headerShown: false,
      animation: reduceMotion ? 'none' : 'fade',
      tabBarActiveTintColor: colors.accent,
      tabBarInactiveTintColor: colors.muted,
      tabBarLabelPosition: 'below-icon',
      tabBarLabelStyle: styles.label,
      tabBarIconStyle: styles.iconSlot,
      tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border,
        borderTopWidth: StyleSheet.hairlineWidth, elevation: 0, shadowOpacity: 0 },
      tabBarHideOnKeyboard: true,
    }}>
      <Tabs.Screen name="calendar" options={{
        title: 'Calendar',
        tabBarIcon: ({ focused }) =>
          <TabIcon focused={focused} active="calendar" inactive="calendar-outline" />,
      }} />
      <Tabs.Screen name="shifts" options={{
        title: session.role === 'worker' ? 'My shifts' : 'Shifts',
        tabBarIcon: ({ focused }) =>
          <TabIcon focused={focused} active="briefcase" inactive="briefcase-outline" />,
      }} />
      <Tabs.Screen name="settings" options={{
        title: 'Settings',
        tabBarIcon: ({ focused }) =>
          <TabIcon focused={focused} active="settings" inactive="settings-outline" />,
      }} />
      <Tabs.Screen name="day" options={{ href: null }} />
      <Tabs.Screen name="all-shifts" options={{ href: null }} />
      <Tabs.Screen name="add-shift" options={{ href: null }} />
      <Tabs.Screen name="shift-details" options={{ href: null }} />
    </Tabs>
    </ShiftDataProvider>
  );
}

const styles = StyleSheet.create({
  iconSlot: { width: 48, height: 28 },
  icon: { width: 48, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11, fontWeight: '600' },
});
