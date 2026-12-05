import React from 'react';
import { createRoot } from 'react-dom/client';
import { Provider } from 'react-redux';
import { HashRouter } from 'react-router-dom';
import App from './App';
import store from './store';
import { AlertProvider } from './context/AlertContext';
import './styles/theme.css';
import './styles/app.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Provider store={store}>
      <AlertProvider>
        {/* HashRouter: packaged Electron loads index.html from disk (file://) */}
        <HashRouter>
          <App />
        </HashRouter>
      </AlertProvider>
    </Provider>
  </React.StrictMode>
);
