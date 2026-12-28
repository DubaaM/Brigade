import '../../global.css';
import { AuthProvider } from '../hooks/AuthProvider';
import RootNavigator from '../navigation/RootNavigator';
import { ThemeProvider } from '../theme/ThemeProvider';

export default function RootLayout() {
  return <ThemeProvider><AuthProvider><RootNavigator /></AuthProvider></ThemeProvider>;
}
