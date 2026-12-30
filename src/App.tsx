/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppProvider, useApp } from './context/AppContext';
import { HomeView } from './components/HomeView';
import { LoginProfileView } from './components/LoginProfileView';
import { RiyazToolsView } from './components/RiyazToolsView';
import { SwaraTrainerView } from './components/SwaraTrainerView';
import { RaagLibraryView } from './components/RaagLibraryView';
import { SurSensorView } from './components/SurSensorView';

const SwarRiyazRouter: React.FC = () => {
  const { view } = useApp();

  switch (view) {
    case 'login':
      return <LoginProfileView />;
    case 'tools':
      return <RiyazToolsView />;
    case 'trainer':
      return <SwaraTrainerView />;
    case 'raags':
      return <RaagLibraryView />;
    case 'sensor':
      return <SurSensorView />;
    case 'home':
    default:
      return <HomeView />;
  }
};

export default function App() {
  return (
    <AppProvider>
      <SwarRiyazRouter />
    </AppProvider>
  );
}
