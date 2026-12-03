import { HealthCard, Screen, UIProvider } from '@template/ui';

export default function App() {
  return (
    <UIProvider>
      <Screen>
        <HealthCard />
      </Screen>
    </UIProvider>
  );
}
