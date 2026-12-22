import { ApplicationsProvider } from './contexts/ApplicationsContext';
import { AppRoutes } from './routes/AppRoutes';

export function App() {
  return (
    <ApplicationsProvider>
      <AppRoutes />
    </ApplicationsProvider>
  );
}

export default App;
