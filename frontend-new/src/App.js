import { LineChart, Line, CartesianGrid, XAxis, YAxis, Tooltip } from 'recharts';
import { useState, useEffect, useCallback, useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import axios from "axios";

import "./App.css";

// This will be set after dynamic import (no duplicate declaration)
let createChart;

function App() {
  // AUTH
  const [isRegister, setIsRegister] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [pageView, setPageView] = useState("dashboard");

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  // DATA
  const [user, setUser] = useState(null);
  const [coins, setCoins] = useState([]);
  const [portfolio, setPortfolio] = useState([]);
  const [activity, setActivity] = useState([]);
  const [sellAmounts, setSellAmounts] = useState({});
  const [darkMode, setDarkMode] = useState(true);
  
  const [notifications, setNotifications] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  // INPUTS
  const [amounts, setAmounts] = useState({});
  const [address, setAddress] = useState("");
  const [transferAmount, setTransferAmount] = useState("");
  const [selectedCoin, setSelectedCoin] = useState("bitcoin");
  const [fundAmount, setFundAmount] = useState("");
  const [withdrawAmount, setWithdrawAmount] = useState("");
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState("phonepe");
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [paymentType, setPaymentType] = useState("add");
  const [paymentUPI, setPaymentUPI] = useState("");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentStatus, setPaymentStatus] = useState("pending");
  const paymentMethods = [
    { id: "phonepe", name: "PhonePe", icon: "📱", color: "#5D3FD3", upi: "cryptoapp@phonepe" },
    { id: "gpay", name: "Google Pay", icon: "💚", color: "#4285F4", upi: "cryptoapp@okhdfcbank" },
    { id: "paytm", name: "Paytm", icon: "💙", color: "#00BAF2", upi: "cryptoapp@paytm" },
    { id: "amazonpay", name: "Amazon Pay", icon: "🛒", color: "#FF9900", upi: "cryptoapp@apl" },
    { id: "whatsapppay", name: "WhatsApp Pay", icon: "💚", color: "#25D366", upi: "cryptoapp@icici" },
    { id: "bhim", name: "BHIM UPI", icon: "🇮🇳", color: "#FF9933", upi: "cryptoapp@upi" }
  ];
  // ========== UNIQUE UPI ID GENERATION ==========
// Generate unique transaction ID for each payment
// ========== STABLE UPI ID GENERATION ==========

// Transaction reference (changes every time - for tracking)
const generateTransactionId = () => {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `TXN${timestamp}${random}`;
};

// FIXED UPI ID - NEVER CHANGES (like a merchant ID)
const FIXED_UPI_ID = "9398223272@superyes";  // ← This will NEVER change!

// Alternative: User-specific but stable (same for all user transactions)
const generateUserUPIId = (userId) => {
  if (!userId) return FIXED_UPI_ID;
  // Create a stable UPI ID based on user ID (same for all their transactions)
  const savedUPI = localStorage.getItem(`user_upi_${userId}`);
  if (savedUPI) return savedUPI;
  
  const userHash = userId.slice(-8);
  const userUPI = `crypto.${userHash}@oksbi`;
  localStorage.setItem(`user_upi_${userId}`, userUPI);
  return userUPI;
};

// Store pending payments
const [pendingPayments, setPendingPayments] = useState(() => {
  const saved = localStorage.getItem("pendingPayments");
  return saved ? JSON.parse(saved) : [];
});

// Save pending payment to localStorage
const savePendingPayment = (paymentRequest) => {
  const updated = [...pendingPayments, paymentRequest];
  setPendingPayments(updated);
  localStorage.setItem("pendingPayments", JSON.stringify(updated));
};
  
  // WALLET ADDRESS VISIBILITY
  const [visibleWallet, setVisibleWallet] = useState(null);

  // ========== SETTINGS STATES ==========
  const [currency, setCurrency] = useState(() => {
    return localStorage.getItem("preferredCurrency") || "usd";
  });
  const [priceAlerts, setPriceAlerts] = useState(() => {
    const saved = localStorage.getItem("priceAlerts");
    return saved ? JSON.parse(saved) : [];
  });
  const [autoRefresh, setAutoRefresh] = useState(() => {
  return Number(localStorage.getItem("autoRefresh")) || 0; // Changed from 30 to 0
});
  const [chartTimeframe, setChartTimeframe] = useState(() => {
    return localStorage.getItem("chartTimeframe") || "24h";
  });
  const [privacyMode, setPrivacyMode] = useState(() => {
    return localStorage.getItem("privacyMode") === "true";
  });
  const [language, setLanguage] = useState(() => {
    return localStorage.getItem("language") || "en";
  });
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(() => {
    return localStorage.getItem("twoFactorEnabled") === "true";
  });
  const [sessionTimeout, setSessionTimeout] = useState(() => {
    return Number(localStorage.getItem("sessionTimeout")) || 30;
  });
  const [soundAlerts, setSoundAlerts] = useState(() => {
    return localStorage.getItem("soundAlerts") !== "false";
  });
  const [show2FAModal, setShow2FAModal] = useState(false);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [alertCoin, setAlertCoin] = useState("");
  const [alertPrice, setAlertPrice] = useState("");
  const [showAlertModal, setShowAlertModal] = useState(false);
  const [exportFormat, setExportFormat] = useState("csv");
  
  // ========== CHART STATES ==========
  const [selectedChartCoin, setSelectedChartCoin] = useState(null);
  const [chartData, setChartData] = useState([]);
  const [showChartModal, setShowChartModal] = useState(false);
  const [chartDays, setChartDays] = useState(7);

  // ========== REAL-TIME CANDLESTICK CHART STATES ==========
  const [ohlcData, setOhlcData] = useState([]);
  const [showRealtimeChartModal, setShowRealtimeChartModal] = useState(false);
  const [selectedInterval, setSelectedInterval] = useState('1m');
  const [wsConnection, setWsConnection] = useState(null);
  const [isChartLoading, setIsChartLoading] = useState(false);
  const chartContainerRef = useRef(null);
  const chartInstance = useRef(null);
  const candlestickSeriesRef = useRef(null);
  const [chartLibLoaded, setChartLibLoaded] = useState(false);

  // ========== REAL-TIME PRICE UPDATE STATES ==========
  const [lastApiCall, setLastApiCall] = useState(0);
const [apiCooldown, setApiCooldown] = useState(false);
  const [priceUpdateInterval, setPriceUpdateInterval] = useState(60000);
  const [lastPriceUpdate, setLastPriceUpdate] = useState(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // BALANCE ANIMATION
  const [displayBalance, setDisplayBalance] = useState(0);

  const userId = user?._id;
  // STATIC BALANCE - ONLY updates when user manually refreshes or does transactions
// STATIC BALANCE - Base USD balance (never changes automatically)
const [staticBalance, setStaticBalance] = useState(0);

// CONVERTED BALANCE - Updates when currency changes
const [convertedBalance, setConvertedBalance] = useState(0);

// Update static balance when user balance changes
useEffect(() => {
  if (user?.balance !== undefined) {
    setStaticBalance(user.balance);
  }
}, [user?.balance]);

// Update converted balance when currency or static balance changes
useEffect(() => {
  const rate = currencyRates[currency] || 1;
  setConvertedBalance(staticBalance * rate);
}, [currency, staticBalance]);
// Load saved portfolio and activity from localStorage when user logs in
// Load saved portfolio and activity from localStorage when user logs in
// Sync user data to localStorage whenever it changes
// Auto-sync user balance to localStorage whenever it changes
// Save user data to localStorage whenever balance changes
useEffect(() => {
  if (user?.email && user?.balance !== undefined) {
    const storedUsers = JSON.parse(localStorage.getItem("crypto_users") || "[]");
    const userIndex = storedUsers.findIndex(u => u.email === user.email);
    
    const updatedUser = {
      ...(storedUsers[userIndex] || {}),
      id: user.id || storedUsers[userIndex]?.id,
      username: user.username,
      email: user.email,
      password: storedUsers[userIndex]?.password || "1234",
      balance: user.balance,
      wallet: user.wallet || storedUsers[userIndex]?.wallet,
      createdAt: user.createdAt || new Date().toISOString()
    };
    
    if (userIndex !== -1) {
      storedUsers[userIndex] = updatedUser;
    } else {
      storedUsers.push(updatedUser);
    }
    
    localStorage.setItem("crypto_users", JSON.stringify(storedUsers));
    console.log("✅ Balance saved to localStorage:", user.balance);
  }
}, [user?.balance, user?.email, user?.id, user?.username, user?.wallet]);

// ========== INITIALIZE DEMO USERS FOR TRANSFER TESTING ==========
useEffect(() => {
  // Fix ALL users' wallet addresses
// COMPLETE FIX - Run this once
const users = JSON.parse(localStorage.getItem("crypto_users") || "[]");

// Add/Update Vignesh account
const vigneshIndex = users.findIndex(u => u.email === "vignesh@crypto.com");
if (vigneshIndex !== -1) {
  users[vigneshIndex].wallet = {
    ...users[vigneshIndex].wallet,
    ethereum: "cffe2d545df224d9030bd182fefe8845b2a74d63"
  };
} else {
  users.push({
    id: "vignesh_" + Date.now(),
    username: "vignesh",
    email: "vignesh@crypto.com",
    password: "1234",
    balance: 10000,
    wallet: {
      bitcoin: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
      ethereum: "cffe2d545df224d9030bd182fefe8845b2a74d63",
      solana: "8xR6Hc7qQyU5Zr2kP9xN1X3zZ7WkFjB5tLm"
    }
  });
}

// // Also ensure current user has wallet
// const currentUserEmail = prompt("Enter your email (Harshitha's email):");
// if (currentUserEmail) {
//   const currentUserIndex = users.findIndex(u => u.email === currentUserEmail);
//   if (currentUserIndex !== -1 && !users[currentUserIndex].wallet) {
//     users[currentUserIndex].wallet = {
//       bitcoin: `btc_${Math.random().toString(36).substring(2, 10)}`,
//       ethereum: `eth_${Math.random().toString(36).substring(2, 10)}`,
//       solana: `sol_${Math.random().toString(36).substring(2, 10)}`
//     };
//   }
// }

localStorage.setItem("crypto_users", JSON.stringify(users));
console.log("✅ Fix applied!");
console.log("Now transfer to: vignesh@crypto.com or use wallet address: cffe2d545df224d9030bd182fefe8845b2a74d63");

// Predefined wallet addresses for different users
const userWallets = {
  "test@crypto.com": {
    bitcoin: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
    ethereum: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
    solana: "8xR6Hc7qQyU5Zr2kP9xN1X3zZ7WkFjB5tLm"
  },
  "demo@crypto.com": {
    bitcoin: "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
    ethereum: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0",
    solana: "SoL111111111111111111111111111111111111"
  },
  "vignesh@crypto.com": {
    bitcoin: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
    ethereum: "cffe2d545df224d9030bd182fefe8845b2a74d63",
    solana: "8xR6Hc7qQyU5Zr2kP9xN1X3zZ7WkFjB5tLm"
  }
};

// Update each user
users.forEach(user => {
  if (userWallets[user.email]) {
    user.wallet = userWallets[user.email];
    console.log(`✅ Updated wallet for ${user.email}`);
  } else if (!user.wallet) {
    // Create random wallet for unknown users
    user.wallet = {
      bitcoin: `bc1q${Math.random().toString(36).substring(2, 15)}`,
      ethereum: `0x${Math.random().toString(36).substring(2, 15)}`,
      solana: `${Math.random().toString(36).substring(2, 15)}`
    };
    console.log(`✅ Created wallet for ${user.email}`);
  }
});

localStorage.setItem("crypto_users", JSON.stringify(users));
console.log("✅ All wallet addresses updated!");
console.log("Users:", users.map(u => ({ email: u.email, wallet: u.wallet })));
  
  // Check if test user already exists
  const testReceiverExists = users.some(u => u.email === "test@crypto.com");
  
  if (!testReceiverExists) {
    // Create a test receiver account
    const testUser = {
      id: "test_receiver_" + Date.now(),
      username: "testuser",
      email: "test@crypto.com",
      password: "1234",
      balance: 5000,
      createdAt: new Date().toISOString(),
      wallet: {
        bitcoin: "1A1zP1eP5QGefi2DMPTfTL5SLmv7DivfNa",
        ethereum: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0"
      }
    };
    
    users.push(testUser);
    localStorage.setItem("crypto_users", JSON.stringify(users));
    console.log("✅ Test user created: test@crypto.com");
  }
  
  // Also create another test user if needed
  const testReceiver2Exists = users.some(u => u.email === "demo@crypto.com");
  if (!testReceiver2Exists) {
    const testUser2 = {
      id: "test_receiver_2_" + Date.now(),
      username: "demouser",
      email: "demo@crypto.com",
      password: "1234",
      balance: 10000,
      createdAt: new Date().toISOString(),
      wallet: {
        bitcoin: "bc1qxy2kgdygjrsqtzq2n0yrf2493p83kkfjhx0wlh",
        ethereum: "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb0"
      }
    };
    
    users.push(testUser2);
    localStorage.setItem("crypto_users", JSON.stringify(users));
    console.log("✅ Test user created: demo@crypto.com");
  }
}, []);

// Update static balance only when user balance actually changes (add/withdraw/buy/sell)
useEffect(() => {
  if (user?.balance !== undefined) {
    setStaticBalance(user.balance);
  }
}, [user?.balance]);

  // CONTACT INFO (Constant)
  const CONTACT_EMAIL = "chvigneshreddy2005@gmail.com";
  const CONTACT_PHONE = "+91 9398223272";

  // Currency conversion rates (relative to USD)
  const currencyRates = {
    usd: 1,
    eur: 0.92,
    gbp: 0.79,
    inr: 83.5
  };

  const currencySymbols = {
    usd: "$",
    eur: "€",
    gbp: "£",
    inr: "₹"
  };

  // Translations for UI text
  const translations = {
    en: {
      welcome: "Welcome back",
      balance: "Total Balance",
      addFunds: "Add Funds",
      withdraw: "Withdraw",
      transfer: "Transfer",
      wallet: "Crypto Wallets",
      market: "Market",
      holdings: "Holdings",
      activity: "Activity",
      settings: "Settings",
      logout: "Logout",
      buy: "Buy",
      sell: "Sell",
      amount: "Amount",
      price: "Price",
      volume: "Volume",
      marketCap: "Market Cap",
      send: "Send",
      add: "Add",
      enterAmount: "Enter amount",
      enterAddress: "Receiver Address",
      selectCoin: "Select Coin",
      contactSupport: "Contact Support",
      email: "Email",
      phone: "Phone",
      memberSince: "Member since",
      justJoined: "Just joined",
      login: "Login",
      register: "Register",
      username: "Username",
      password: "Password",
      back: "Back",
      allFieldsRequired: "All fields required",
      registeredSuccess: "Registered Successfully",
      registerFailed: "Register Failed",
      loginFailed: "Login Failed",
      enterValidAmount: "Enter valid amount",
      fundsAdded: "Funds added",
      failedAddFunds: "Failed to add funds",
      withdrawSuccess: "Withdraw successful",
      withdrawFailed: "Withdraw failed",
      enterValidData: "Enter valid data",
      transferSuccess: "Transfer Successful",
      transferFailed: "Transfer failed",
      boughtSuccess: "Bought successfully",
      buyFailed: "Buy failed",
      soldSuccess: "Sold successfully",
      sellFailed: "Sell failed",
      holdingsEmpty: "No holdings yet. Buy some coins!",
      activityEmpty: "No activity yet",
      marketCapLabel: "Market Cap",
      volumeLabel: "Volume",
      priceLabel: "Price",
      buyAmount: "Buy Amount",
      sellAmount: "Sell Amount",
      currentValue: "Current Value",
      totalBalance: "Total Balance",
      quickActions: "Quick Actions",
      cryptoWallets: "Crypto Wallets",
      clickToReveal: "Click eye icon to reveal address",
      dashboard: "Dashboard",
      theme: "Theme",
      lightMode: "Light Mode",
      darkMode: "Dark Mode",
      privacyModeOn: "Privacy Mode On",
      privacyModeOff: "Privacy Mode Off",
      currencySettings: "Currency Settings",
      displayCurrency: "Display Currency",
      languageSettings: "Language Settings",
      selectLanguage: "Select Language",
      notificationSettings: "Notification Settings",
      enableNotifications: "Enable Notifications",
      soundAlertsLabel: "Sound Alerts",
      autoRefreshLabel: "Auto Refresh",
      priceAlertsLabel: "Price Alerts",
      addNewAlert: "Add New Alert",
      activeAlerts: "Active Alerts",
      targetPrice: "Target Price",
      setAlert: "Set Alert",
      cancel: "Cancel",
      securitySettings: "Security Settings",
      twoFactorAuth: "Two-Factor Authentication",
      enable2FA: "Enable 2FA",
      disable2FA: "Disable 2FA",
      sessionTimeoutLabel: "Session Timeout",
      minutes: "minutes",
      hour: "hour",
      never: "Never",
      chartSettings: "Chart Settings",
      defaultTimeframe: "Default Timeframe",
      dataExport: "Data Export",
      exportFormat: "Export Format",
      exportData: "Export My Data",
      accountInfo: "Account Info",
      demoCode: "Demo: Use code",
      enter2FACode: "Enter the verification code from your authenticator app",
      verify: "Verify",
      selectCoinPlaceholder: "Select Coin",
      off: "Off",
      seconds: "seconds",
      minute: "minute",
      confirm: "Confirm",
      close: "Close",
      hours: "Hours",
      days: "Days",
      print: "Print",
      mute: "Mute",
      enable: "Enable",
      disable: "Disable",
      triggered: "Triggered",
      at: "at",
      changedTo: "changed to",
      thisMonth: "this month",
      prev: "Prev",
      next: "Next",
      page: "Page",
      coin: "Coin",
      chart: "Chart",
      priceUpdate: "Price Updates",
      autoPriceRefresh: "Auto Price Refresh",
      updatingPrices: "Updating prices...",
      livePrices: "Live prices",
      lastUpdate: "Last update",
      refresh: "Refresh",
      every10Sec: "Every 10 seconds",
      every30Sec: "Every 30 seconds",
      every1Min: "Every 1 minute",
      every2Min: "Every 2 minutes",
      every5Min: "Every 5 minutes",
      manualOnly: "Manual only",
      liveChart: "Live Chart",
      candlestickChart: "Candlestick Chart",
      realTimeUpdates: "Real-time updates via WebSocket",
      howToRead: "How to read: Green candles = price closed higher (bullish), Red candles = price closed lower (bearish)",
      interval: "Interval"
    },
    es: {
      welcome: "Bienvenido de nuevo",
      balance: "Saldo Total",
      addFunds: "Agregar Fondos",
      withdraw: "Retirar",
      transfer: "Transferir",
      wallet: "Carteras Cripto",
      market: "Mercado",
      holdings: "Tenencias",
      activity: "Actividad",
      settings: "Configuración",
      logout: "Cerrar Sesión",
      buy: "Comprar",
      sell: "Vender",
      amount: "Cantidad",
      price: "Precio",
      volume: "Volumen",
      marketCap: "Cap. Mercado",
      send: "Enviar",
      add: "Agregar",
      enterAmount: "Ingrese cantidad",
      enterAddress: "Dirección del receptor",
      selectCoin: "Seleccionar Moneda",
      contactSupport: "Soporte",
      email: "Correo",
      phone: "Teléfono",
      memberSince: "Miembro desde",
      justJoined: "Recién unido",
      login: "Iniciar Sesión",
      register: "Registrarse",
      username: "Nombre de usuario",
      password: "Contraseña",
      back: "Atrás",
      allFieldsRequired: "Todos los campos son obligatorios",
      registeredSuccess: "Registrado exitosamente",
      registerFailed: "Registro fallido",
      loginFailed: "Inicio de sesión fallido",
      enterValidAmount: "Ingrese una cantidad válida",
      fundsAdded: "Fondos agregados",
      failedAddFunds: "Error al agregar fondos",
      withdrawSuccess: "Retiro exitoso",
      withdrawFailed: "Retiro fallido",
      enterValidData: "Ingrese datos válidos",
      transferSuccess: "Transferencia exitosa",
      transferFailed: "Transferencia fallida",
      boughtSuccess: "Comprado exitosamente",
      buyFailed: "Compra fallida",
      soldSuccess: "Vendido exitosamente",
      sellFailed: "Venta fallida",
      holdingsEmpty: "No hay tenencias. ¡Compre algunas monedas!",
      activityEmpty: "No hay actividad todavía",
      marketCapLabel: "Cap. Mercado",
      volumeLabel: "Volumen",
      priceLabel: "Precio",
      buyAmount: "Cantidad a Comprar",
      sellAmount: "Cantidad a Vender",
      currentValue: "Valor Actual",
      totalBalance: "Saldo Total",
      quickActions: "Acciones Rápidas",
      cryptoWallets: "Carteras Cripto",
      clickToReveal: "Haga clic en el ícono del ojo para revelar la dirección",
      dashboard: "Tablero",
      theme: "Tema",
      lightMode: "Modo Claro",
      darkMode: "Modo Oscuro",
      privacyModeOn: "Modo Privacidad Activado",
      privacyModeOff: "Modo Privacidad Desactivado",
      currencySettings: "Configuración de Moneda",
      displayCurrency: "Moneda de Visualización",
      languageSettings: "Configuración de Idioma",
      selectLanguage: "Seleccionar Idioma",
      notificationSettings: "Configuración de Notificaciones",
      enableNotifications: "Activar Notificaciones",
      soundAlertsLabel: "Alertas de Sonido",
      autoRefreshLabel: "Actualización Automática",
      priceAlertsLabel: "Alertas de Precio",
      addNewAlert: "Agregar Nueva Alerta",
      activeAlerts: "Alertas Activas",
      targetPrice: "Precio Objetivo",
      setAlert: "Establecer Alerta",
      cancel: "Cancelar",
      securitySettings: "Configuración de Seguridad",
      twoFactorAuth: "Autenticación de Dos Factores",
      enable2FA: "Activar 2FA",
      disable2FA: "Desactivar 2FA",
      sessionTimeoutLabel: "Tiempo de Espera de Sesión",
      minutes: "minutos",
      hour: "hora",
      never: "Nunca",
      chartSettings: "Configuración de Gráficos",
      defaultTimeframe: "Marco de Tiempo Predeterminado",
      dataExport: "Exportación de Datos",
      exportFormat: "Formato de Exportación",
      exportData: "Exportar Mis Datos",
      accountInfo: "Información de la Cuenta",
      demoCode: "Demostración: Use el código",
      enter2FACode: "Ingrese el código de verificación de su aplicación de autenticación",
      verify: "Verificar",
      selectCoinPlaceholder: "Seleccionar Moneda",
      off: "Apagado",
      seconds: "segundos",
      minute: "minuto",
      confirm: "Confirmar",
      close: "Cerrar",
      hours: "Horas",
      days: "Días",
      print: "Imprimir",
      mute: "Silenciar",
      enable: "Activar",
      disable: "Desactivar",
      triggered: "Activada",
      at: "en",
      changedTo: "cambiado a",
      thisMonth: "este mes",
      prev: "Anterior",
      next: "Siguiente",
      page: "Página",
      coin: "Moneda",
      chart: "Gráfico",
      priceUpdate: "Actualización de Precios",
      autoPriceRefresh: "Actualización Automática",
      updatingPrices: "Actualizando precios...",
      livePrices: "Precios en vivo",
      lastUpdate: "Última actualización",
      refresh: "Actualizar",
      every10Sec: "Cada 10 segundos",
      every30Sec: "Cada 30 segundos",
      every1Min: "Cada 1 minuto",
      every2Min: "Cada 2 minutos",
      every5Min: "Cada 5 minutos",
      manualOnly: "Solo manual",
      liveChart: "Gráfico en Vivo",
      candlestickChart: "Gráfico de Velas",
      realTimeUpdates: "Actualizaciones en tiempo real vía WebSocket",
      howToRead: "Cómo leer: Velas verdes = precio cerró más alto (alcista), Velas rojas = precio cerró más bajo (bajista)",
      interval: "Intervalo"
    },
    fr: {
      welcome: "Bon retour",
      balance: "Solde Total",
      addFunds: "Ajouter des fonds",
      withdraw: "Retirer",
      transfer: "Transférer",
      wallet: "Portefeuilles Crypto",
      market: "Marché",
      holdings: "Portefeuille",
      activity: "Activité",
      settings: "Paramètres",
      logout: "Déconnexion",
      buy: "Acheter",
      sell: "Vendre",
      amount: "Montant",
      price: "Prix",
      volume: "Volume",
      marketCap: "Cap. Marché",
      send: "Envoyer",
      add: "Ajouter",
      enterAmount: "Entrez le montant",
      enterAddress: "Adresse du destinataire",
      selectCoin: "Sélectionnez la pièce",
      contactSupport: "Support",
      email: "E-mail",
      phone: "Téléphone",
      memberSince: "Membre depuis",
      justJoined: "Nouveau membre",
      login: "Connexion",
      register: "S'inscrire",
      username: "Nom d'utilisateur",
      password: "Mot de passe",
      back: "Retour",
      allFieldsRequired: "Tous les champs sont requis",
      registeredSuccess: "Inscription réussie",
      registerFailed: "Échec de l'inscription",
      loginFailed: "Échec de la connexion",
      enterValidAmount: "Entrez un montant valide",
      fundsAdded: "Fonds ajoutés",
      failedAddFunds: "Échec de l'ajout de fonds",
      withdrawSuccess: "Retrait réussi",
      withdrawFailed: "Échec du retrait",
      enterValidData: "Entrez des données valides",
      transferSuccess: "Transfert réussi",
      transferFailed: "Échec du transfert",
      boughtSuccess: "Achat réussi",
      buyFailed: "Échec de l'achat",
      soldSuccess: "Vente réussie",
      sellFailed: "Échec de la vente",
      holdingsEmpty: "Aucune position. Achetez des pièces!",
      activityEmpty: "Aucune activité pour le moment",
      marketCapLabel: "Cap. Marché",
      volumeLabel: "Volume",
      priceLabel: "Prix",
      buyAmount: "Montant d'achat",
      sellAmount: "Montant de vente",
      currentValue: "Valeur actuelle",
      totalBalance: "Solde Total",
      quickActions: "Actions Rapides",
      cryptoWallets: "Portefeuilles Crypto",
      clickToReveal: "Cliquez sur l'icône de l'œil pour révéler l'adresse",
      dashboard: "Tableau de bord",
      theme: "Thème",
      lightMode: "Mode Clair",
      darkMode: "Mode Sombre",
      privacyModeOn: "Mode Confidentialité Activé",
      privacyModeOff: "Mode Confidentialité Désactivé",
      currencySettings: "Paramètres de Devise",
      displayCurrency: "Devise d'Affichage",
      languageSettings: "Paramètres de Langue",
      selectLanguage: "Sélectionnez la Langue",
      notificationSettings: "Paramètres de Notification",
      enableNotifications: "Activer les Notifications",
      soundAlertsLabel: "Alertes Sonores",
      autoRefreshLabel: "Actualisation Automatique",
      priceAlertsLabel: "Alertes de Prix",
      addNewAlert: "Ajouter une Alerte",
      activeAlerts: "Alertes Actives",
      targetPrice: "Prix Cible",
      setAlert: "Définir l'Alerte",
      cancel: "Annuler",
      securitySettings: "Paramètres de Sécurité",
      twoFactorAuth: "Authentification à Deux Facteurs",
      enable2FA: "Activer 2FA",
      disable2FA: "Désactiver 2FA",
      sessionTimeoutLabel: "Délai d'Inactivité",
      minutes: "minutes",
      hour: "heure",
      never: "Jamais",
      chartSettings: "Paramètres des Graphiques",
      defaultTimeframe: "Période par Défaut",
      dataExport: "Exportation des Données",
      exportFormat: "Format d'Exportation",
      exportData: "Exporter Mes Données",
      accountInfo: "Informations du Compte",
      demoCode: "Démo: Utilisez le code",
      enter2FACode: "Entrez le code de vérification de votre application d'authentification",
      verify: "Vérifier",
      selectCoinPlaceholder: "Sélectionnez une Pièce",
      off: "Désactivé",
      seconds: "secondes",
      minute: "minute",
      confirm: "Confirmer",
      close: "Fermer",
      hours: "Heures",
      days: "Jours",
      print: "Imprimer",
      mute: "Muette",
      enable: "Activer",
      disable: "Désactiver",
      triggered: "Déclenchée",
      at: "à",
      changedTo: "changé en",
      thisMonth: "ce mois",
      prev: "Préc",
      next: "Suiv",
      page: "Page",
      coin: "Pièce",
      chart: "Graphique",
      priceUpdate: "Mise à jour des prix",
      autoPriceRefresh: "Actualisation auto",
      updatingPrices: "Mise à jour...",
      livePrices: "Prix en direct",
      lastUpdate: "Dernière mise à jour",
      refresh: "Actualiser",
      every10Sec: "Toutes les 10 sec",
      every30Sec: "Toutes les 30 sec",
      every1Min: "Toutes les 1 min",
      every2Min: "Toutes les 2 min",
      every5Min: "Toutes les 5 min",
      manualOnly: "Manuel uniquement",
      liveChart: "Graphique en Direct",
      candlestickChart: "Graphique en Chandeliers",
      realTimeUpdates: "Mises à jour en temps réel via WebSocket",
      howToRead: "Comment lire: Bougies vertes = prix plus haut (hausse), Bougies rouges = prix plus bas (baisse)",
      interval: "Intervalle"
    },
    de: {
      welcome: "Willkommen zurück",
      balance: "Gesamtguthaben",
      addFunds: "Geld einzahlen",
      withdraw: "Auszahlen",
      transfer: "Überweisen",
      wallet: "Krypto-Wallets",
      market: "Markt",
      holdings: "Bestände",
      activity: "Aktivität",
      settings: "Einstellungen",
      logout: "Abmelden",
      buy: "Kaufen",
      sell: "Verkaufen",
      amount: "Betrag",
      price: "Preis",
      volume: "Volumen",
      marketCap: "Marktkap.",
      send: "Senden",
      add: "Hinzufügen",
      enterAmount: "Betrag eingeben",
      enterAddress: "Empfängeradresse",
      selectCoin: "Münze auswählen",
      contactSupport: "Support",
      email: "E-Mail",
      phone: "Telefon",
      memberSince: "Mitglied seit",
      justJoined: "Neu beigetreten",
      login: "Anmelden",
      register: "Registrieren",
      username: "Benutzername",
      password: "Passwort",
      back: "Zurück",
      allFieldsRequired: "Alle Felder sind erforderlich",
      registeredSuccess: "Erfolgreich registriert",
      registerFailed: "Registrierung fehlgeschlagen",
      loginFailed: "Anmeldung fehlgeschlagen",
      enterValidAmount: "Gültigen Betrag eingeben",
      fundsAdded: "Geld eingezahlt",
      failedAddFunds: "Einzahlung fehlgeschlagen",
      withdrawSuccess: "Auszahlung erfolgreich",
      withdrawFailed: "Auszahlung fehlgeschlagen",
      enterValidData: "Gültige Daten eingeben",
      transferSuccess: "Überweisung erfolgreich",
      transferFailed: "Überweisung fehlgeschlagen",
      boughtSuccess: "Erfolgreich gekauft",
      buyFailed: "Kauf fehlgeschlagen",
      soldSuccess: "Erfolgreich verkauft",
      sellFailed: "Verkauf fehlgeschlagen",
      holdingsEmpty: "Keine Bestände. Kaufen Sie einige Münzen!",
      activityEmpty: "Noch keine Aktivität",
      marketCapLabel: "Marktkap.",
      volumeLabel: "Volumen",
      priceLabel: "Preis",
      buyAmount: "Kaufbetrag",
      sellAmount: "Verkaufsbetrag",
      currentValue: "Aktueller Wert",
      totalBalance: "Gesamtguthaben",
      quickActions: "Schnellaktionen",
      cryptoWallets: "Krypto-Wallets",
      clickToReveal: "Klicken Sie auf das Augensymbol, um die Adresse anzuzeigen",
      dashboard: "Dashboard",
      theme: "Thema",
      lightMode: "Heller Modus",
      darkMode: "Dunkler Modus",
      privacyModeOn: "Datenschutzmodus Aktiviert",
      privacyModeOff: "Datenschutzmodus Deaktiviert",
      currencySettings: "Währungseinstellungen",
      displayCurrency: "Anzeigewährung",
      languageSettings: "Spracheinstellungen",
      selectLanguage: "Sprache auswählen",
      notificationSettings: "Benachrichtigungseinstellungen",
      enableNotifications: "Benachrichtigungen aktivieren",
      soundAlertsLabel: "Ton-Alarme",
      autoRefreshLabel: "Automatische Aktualisierung",
      priceAlertsLabel: "Preisalarme",
      addNewAlert: "Neuen Alarm hinzufügen",
      activeAlerts: "Aktive Alarme",
      targetPrice: "Zielpreis",
      setAlert: "Alarm setzen",
      cancel: "Abbrechen",
      securitySettings: "Sicherheitseinstellungen",
      twoFactorAuth: "Zwei-Faktor-Authentifizierung",
      enable2FA: "2FA aktivieren",
      disable2FA: "2FA deaktivieren",
      sessionTimeoutLabel: "Sitzungszeitlimit",
      minutes: "Minuten",
      hour: "Stunde",
      never: "Nie",
      chartSettings: "Diagrammeinstellungen",
      defaultTimeframe: "Standardzeitraum",
      dataExport: "Datenexport",
      exportFormat: "Exportformat",
      exportData: "Meine Daten exportieren",
      accountInfo: "Kontoinformationen",
      demoCode: "Demo: Verwenden Sie den Code",
      enter2FACode: "Geben Sie den Verifizierungscode aus Ihrer Authentifikator-App ein",
      verify: "Verifizieren",
      selectCoinPlaceholder: "Münze auswählen",
      off: "Aus",
      seconds: "Sekunden",
      minute: "Minute",
      confirm: "Bestätigen",
      close: "Schließen",
      hours: "Stunden",
      days: "Tage",
      print: "Drucken",
      mute: "Stumm",
      enable: "Aktivieren",
      disable: "Deaktivieren",
      triggered: "Ausgelöst",
      at: "bei",
      changedTo: "geändert zu",
      thisMonth: "diesen Monat",
      prev: "Vorherige",
      next: "Nächste",
      page: "Seite",
      coin: "Münze",
      chart: "Diagramm",
      priceUpdate: "Preisaktualisierung",
      autoPriceRefresh: "Auto-Preisaktualisierung",
      updatingPrices: "Aktualisiere Preise...",
      livePrices: "Live-Preise",
      lastUpdate: "Letzte Aktualisierung",
      refresh: "Aktualisieren",
      every10Sec: "Alle 10 Sekunden",
      every30Sec: "Alle 30 Sekunden",
      every1Min: "Alle 1 Minute",
      every2Min: "Alle 2 Minuten",
      every5Min: "Alle 5 Minuten",
      manualOnly: "Nur manuell",
      liveChart: "Live-Diagramm",
      candlestickChart: "Kerzendiagramm",
      realTimeUpdates: "Echtzeit-Updates via WebSocket",
      howToRead: "So lesen Sie: Grüne Kerzen = Preis schloss höher (bullisch), Rote Kerzen = Preis schloss niedriger (bärisch)",
      interval: "Intervall"
    },
    zh: {
      welcome: "欢迎回来",
      balance: "总余额",
      addFunds: "添加资金",
      withdraw: "提现",
      transfer: "转账",
      wallet: "加密货币钱包",
      market: "市场",
      holdings: "持仓",
      activity: "活动",
      settings: "设置",
      logout: "退出登录",
      buy: "购买",
      sell: "出售",
      amount: "数量",
      price: "价格",
      volume: "成交量",
      marketCap: "市值",
      send: "发送",
      add: "添加",
      enterAmount: "输入金额",
      enterAddress: "接收地址",
      selectCoin: "选择币种",
      contactSupport: "联系支持",
      email: "邮箱",
      phone: "电话",
      memberSince: "加入于",
      justJoined: "新加入",
      login: "登录",
      register: "注册",
      username: "用户名",
      password: "密码",
      back: "返回",
      allFieldsRequired: "所有字段都是必填的",
      registeredSuccess: "注册成功",
      registerFailed: "注册失败",
      loginFailed: "登录失败",
      enterValidAmount: "输入有效金额",
      fundsAdded: "资金已添加",
      failedAddFunds: "添加资金失败",
      withdrawSuccess: "提现成功",
      withdrawFailed: "提现失败",
      enterValidData: "输入有效数据",
      transferSuccess: "转账成功",
      transferFailed: "转账失败",
      boughtSuccess: "购买成功",
      buyFailed: "购买失败",
      soldSuccess: "出售成功",
      sellFailed: "出售失败",
      holdingsEmpty: "暂无持仓。购买一些币吧！",
      activityEmpty: "暂无活动",
      marketCapLabel: "市值",
      volumeLabel: "成交量",
      priceLabel: "价格",
      buyAmount: "购买数量",
      sellAmount: "出售数量",
      currentValue: "当前价值",
      totalBalance: "总余额",
      quickActions: "快捷操作",
      cryptoWallets: "加密货币钱包",
      clickToReveal: "点击眼睛图标显示地址",
      dashboard: "仪表板",
      theme: "主题",
      lightMode: "亮色模式",
      darkMode: "暗色模式",
      privacyModeOn: "隐私模式已开启",
      privacyModeOff: "隐私模式已关闭",
      currencySettings: "货币设置",
      displayCurrency: "显示货币",
      languageSettings: "语言设置",
      selectLanguage: "选择语言",
      notificationSettings: "通知设置",
      enableNotifications: "启用通知",
      soundAlertsLabel: "声音提醒",
      autoRefreshLabel: "自动刷新",
      priceAlertsLabel: "价格提醒",
      addNewAlert: "添加新提醒",
      activeAlerts: "活跃提醒",
      targetPrice: "目标价格",
      setAlert: "设置提醒",
      cancel: "取消",
      securitySettings: "安全设置",
      twoFactorAuth: "双因素认证",
      enable2FA: "启用2FA",
      disable2FA: "禁用2FA",
      sessionTimeoutLabel: "会话超时",
      minutes: "分钟",
      hour: "小时",
      never: "从不",
      chartSettings: "图表设置",
      defaultTimeframe: "默认时间范围",
      dataExport: "数据导出",
      exportFormat: "导出格式",
      exportData: "导出我的数据",
      accountInfo: "账户信息",
      demoCode: "演示：使用代码",
      enter2FACode: "输入您的验证器应用程序中的验证码",
      verify: "验证",
      selectCoinPlaceholder: "选择币种",
      off: "关闭",
      seconds: "秒",
      minute: "分钟",
      confirm: "确认",
      close: "关闭",
      hours: "小时",
      days: "天",
      print: "打印",
      mute: "静音",
      enable: "启用",
      disable: "禁用",
      triggered: "已触发",
      at: "在",
      changedTo: "更改为",
      thisMonth: "本月",
      prev: "上一页",
      next: "下一页",
      page: "第",
      coin: "币种",
      chart: "图表",
      priceUpdate: "价格更新",
      autoPriceRefresh: "自动价格刷新",
      updatingPrices: "正在更新价格...",
      livePrices: "实时价格",
      lastUpdate: "上次更新",
      refresh: "刷新",
      every10Sec: "每10秒",
      every30Sec: "每30秒",
      every1Min: "每1分钟",
      every2Min: "每2分钟",
      every5Min: "每5分钟",
      manualOnly: "仅手动",
      liveChart: "实时图表",
      candlestickChart: "K线图",
      realTimeUpdates: "通过WebSocket实时更新",
      howToRead: "如何阅读：绿色蜡烛=收盘价更高（看涨），红色蜡烛=收盘价更低（看跌）",
      interval: "时间间隔"
    }
  };

  // Helper function to get translated text
  const t = useCallback((key) => {
    const translations = {
      en: {
        welcome: "Welcome back", balance: "Total Balance", addFunds: "Add Funds",
        withdraw: "Withdraw", transfer: "Transfer", wallet: "Crypto Wallets",
        market: "Market", holdings: "Holdings", activity: "Activity",
        settings: "Settings", logout: "Logout", buy: "Buy", sell: "Sell",
        amount: "Amount", price: "Price", volume: "Volume", marketCap: "Market Cap",
        send: "Send", add: "Add", enterAmount: "Enter amount", enterAddress: "Receiver Address",
        selectCoin: "Select Coin", contactSupport: "Contact Support", email: "Email",
        phone: "Phone", memberSince: "Member since", justJoined: "Just joined",
        login: "Login", register: "Register", username: "Username", password: "Password",
        back: "Back", allFieldsRequired: "All fields required", registeredSuccess: "Registered Successfully",
        registerFailed: "Register Failed", loginFailed: "Login Failed", enterValidAmount: "Enter valid amount",
        fundsAdded: "Funds added", withdrawSuccess: "Withdraw successful", transferSuccess: "Transfer Successful",
        boughtSuccess: "Bought successfully", sellSuccess: "Sold successfully",
        holdingsEmpty: "No holdings yet", activityEmpty: "No activity yet",
        dashboard: "Dashboard", theme: "Theme", lightMode: "Light Mode", darkMode: "Dark Mode",
        privacyModeOn: "Privacy Mode On", privacyModeOff: "Privacy Mode Off",
        currencySettings: "Currency Settings", displayCurrency: "Display Currency",
        languageSettings: "Language Settings", selectLanguage: "Select Language",
        notificationSettings: "Notification Settings", enableNotifications: "Enable Notifications",
        soundAlertsLabel: "Sound Alerts", autoRefreshLabel: "Auto Refresh",
        priceAlertsLabel: "Price Alerts", addNewAlert: "Add New Alert",
        activeAlerts: "Active Alerts", targetPrice: "Target Price", setAlert: "Set Alert",
        cancel: "Cancel", securitySettings: "Security Settings", twoFactorAuth: "Two-Factor Authentication",
        enable2FA: "Enable 2FA", disable2FA: "Disable 2FA", sessionTimeoutLabel: "Session Timeout",
        minutes: "minutes", hour: "hour", never: "Never", chartSettings: "Chart Settings",
        defaultTimeframe: "Default Timeframe", dataExport: "Data Export", exportFormat: "Export Format",
        exportData: "Export My Data", accountInfo: "Account Info", demoCode: "Demo: Use code",
        enter2FACode: "Enter the verification code", verify: "Verify",
        selectCoinPlaceholder: "Select Coin", off: "Off", seconds: "seconds", minute: "minute",
        confirm: "Confirm", close: "Close", hours: "Hours", days: "Days", print: "Print",
        mute: "Mute", enable: "Enable", disable: "Disable", triggered: "Triggered",
        at: "at", changedTo: "changed to", thisMonth: "this month", prev: "Prev", next: "Next",
        page: "Page", coin: "Coin", chart: "Chart", priceUpdate: "Price Updates",
        autoPriceRefresh: "Auto Price Refresh", updatingPrices: "Updating prices...",
        livePrices: "Live prices", lastUpdate: "Last update", refresh: "Refresh",
        manualOnly: "Manual only", liveChart: "Live Chart", candlestickChart: "Candlestick Chart",
        howToRead: "Green candles = bullish, Red candles = bearish", interval: "Interval",
        // Payment translations
        selectPaymentMethod: "Select Payment Method", upiId: "UPI ID",
        scanToPay: "Scan QR Code to Pay", transactionId: "Transaction ID",
        enterTransactionId: "Enter Transaction ID", confirmPayment: "Confirm Payment",
        paymentSuccessful: "Payment Successful!", paymentFailed: "Payment Failed",
        processingPayment: "Processing Payment...", withdrawViaUPI: "Withdraw via UPI",
        enterUPI: "Enter Your UPI ID", amountToWithdraw: "Amount to Withdraw",
        requestWithdraw: "Request Withdrawal", withdrawalRequestSent: "Withdrawal request sent!"
      }
    };
    return translations[language]?.[key] || translations.en[key] || key;
  }, [language]);
  

  // Force refresh - bypasses all caching
  // Force refresh - bypasses all caching with cooldown
const forceRefreshPrices = async () => {
  // Check cooldown (30 seconds between forced refreshes)
  const now = Date.now();
  if (now - lastApiCall < 30000) {
    console.log("API cooldown active, please wait");
    alert("Please wait 30 seconds between manual refreshes");
    return;
  }
  
  setIsRefreshing(true);
  setLastApiCall(now);
  
  try {
    const bustCache = Date.now();
    const res = await axios.get(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=${currency}&order=market_cap_desc&per_page=${limit}&page=${page}&sparkline=false&_=${bustCache}`, {
      headers: {
        'Cache-Control': 'no-cache',
        'Pragma': 'no-cache'
      },
      timeout: 10000
    });
    setCoins(res.data);
    setLastPriceUpdate(new Date());
    setApiCooldown(false);
  } catch (err) {
    console.log("Force refresh error:", err);
    if (err.response?.status === 429) {
      alert("Rate limit exceeded. Please wait 1 minute before refreshing.");
      setApiCooldown(true);
      setTimeout(() => setApiCooldown(false), 60000);
    }
  } finally {
    setIsRefreshing(false);
  }
};

  // Helper function to format date properly
  const formatMemberSince = (dateString) => {
    if (!dateString) {
      return t('justJoined');
    }
    
    try {
      const date = new Date(dateString);
      if (isNaN(date.getTime())) {
        return t('justJoined');
      }
      
      return date.toLocaleDateString(language === 'en' ? 'en-US' : 
                                     language === 'es' ? 'es-ES' :
                                     language === 'fr' ? 'fr-FR' :
                                     language === 'de' ? 'de-DE' : 'zh-CN', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch (error) {
      return t('justJoined');
    }
  };

  // Convert price based on currency
  const convertPrice = useCallback((priceInUSD) => {
    if (!priceInUSD) return 0;
    const rate = currencyRates[currency] || 1;
    return priceInUSD * rate;
  }, [currency]);

  // Format price with currency symbol
  const formatPrice = useCallback((priceInDisplayCurrency) => {
    if (priceInDisplayCurrency === undefined || priceInDisplayCurrency === null) return `${currencySymbols[currency]}0.00`;
    const symbol = currencySymbols[currency] || "$";
    return `${symbol}${priceInDisplayCurrency.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }, [currency]);
  
  const getConvertedBalance = useCallback(() => {
    if (!user?.balance) return 0;
    const rate = currencyRates[currency] || 1;
    return user.balance * rate;
  }, [user?.balance, currency]);
// ========== PAYMENT FUNCTIONS ==========
  // ========== PAYMENT FUNCTIONS ==========
// ========== PAYMENT FUNCTIONS ==========
const openPaymentModal = (type, amount) => {
  if (!amount || Number(amount) <= 0) {
    alert(t('enterValidAmount'));
    return;
  }
  
  // Use REAL bank UPI ID that PhonePe/GPay will recognize
  // Format: anyname@bankhandle (must be a real bank PSP)
  const fixedUPI = "9398223272@superyes";  // ✅ Works with all UPI apps!
  
  // Generate unique transaction reference for tracking
  const transactionRef = `TXN${Date.now()}${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
  
  sessionStorage.setItem("currentUPIId", fixedUPI);
  sessionStorage.setItem("currentTransactionId", transactionRef);
  sessionStorage.setItem("currentAmount", amount);
  
  setPaymentType(type);
  setPaymentUPI("");
  setPaymentReference("");
  setPaymentStatus("pending");
  setShowPaymentModal(true);
};

const openWithdrawModal = (type, amount) => {
  if (!amount || Number(amount) <= 0) {
    alert(t('enterValidAmount'));
    return;
  }
  
  // Generate unique IDs for this transaction
  const transactionId = generateTransactionId();
  // Store in session storage for this modal instance
  sessionStorage.setItem("currentTransactionId", transactionId);
  sessionStorage.setItem("currentAmount", amount);
  
  setPaymentType(type);
  setPaymentUPI("");
  setPaymentReference("");
  setPaymentStatus("pending");
  setShowPaymentModal(true);
};

  const verifyPayment = async () => {
  if (paymentType === "add" && !paymentReference) {
    alert("Transaction ID is required");
    return;
  }
  if (paymentType === "withdraw" && !paymentUPI) {
    alert("UPI ID is required");
    return;
  }

  setPaymentStatus("processing");
  
  setTimeout(async () => {
    try {
      if (paymentType === "add") {
        const amount = fundAmount;
        const expectedTransactionId = sessionStorage.getItem("currentTransactionId");
        
        // For demo: Accept any non-empty transaction ID or TEST prefix
        if (!paymentReference || paymentReference.trim() === "") {
          alert("❌ Please enter a Transaction ID");
          setPaymentStatus("failed");
          return;
        }
        
        // DEMO MODE: Simulate successful payment without backend
        // Update local user balance
        const currentBalance = user?.balance || 0;
        const newBalance = currentBalance + Number(amount);
        
        // Update user state
        setUser(prev => ({ ...prev, balance: newBalance }));
        
        // Add to activity (local)
        const newActivity = {
          _id: Date.now(),
          type: "deposit",
          amount: Number(amount),
          paymentMethod: selectedPaymentMethod,
          transactionId: paymentReference,
          date: new Date()
        };
        setActivity(prev => [newActivity, ...prev]);
        
        // Store in localStorage for persistence
        const storedUsers = JSON.parse(localStorage.getItem("crypto_users") || "[]");
        const userIndex = storedUsers.findIndex(u => u.email === user?.email);
        if (userIndex !== -1) {
          storedUsers[userIndex].balance = newBalance;
          localStorage.setItem("crypto_users", JSON.stringify(storedUsers));
        }
        
        alert(`✅ Demo Payment Successful! ${currencySymbols[currency]}${amount} added to wallet`);
        setFundAmount("");
        
      } else {
        const amount = withdrawAmount;
        
        // DEMO MODE: Simulate withdrawal request
        const currentBalance = user?.balance || 0;
        
        if (currentBalance < Number(amount)) {
          alert("❌ Insufficient balance!");
          setPaymentStatus("failed");
          return;
        }
        
        const newBalance = currentBalance - Number(amount);
        
        // Update user state
        setUser(prev => ({ ...prev, balance: newBalance }));
        
        // Add to activity (local)
        const newActivity = {
          _id: Date.now(),
          type: "withdraw_request",
          amount: Number(amount),
          upiId: paymentUPI,
          paymentMethod: selectedPaymentMethod,
          date: new Date()
        };
        setActivity(prev => [newActivity, ...prev]);
        
        // Store in localStorage for persistence
        const storedUsers = JSON.parse(localStorage.getItem("crypto_users") || "[]");
        const userIndex = storedUsers.findIndex(u => u.email === user?.email);
        if (userIndex !== -1) {
          storedUsers[userIndex].balance = newBalance;
          localStorage.setItem("crypto_users", JSON.stringify(storedUsers));
        }
        
        alert(`✅ Withdrawal request sent to ${paymentUPI}`);
        setWithdrawAmount("");
      }
      
      setPaymentStatus("success");
      setShowPaymentModal(false);
      
      // Clear session storage
      sessionStorage.removeItem("currentUPIId");
      sessionStorage.removeItem("currentTransactionId");
      sessionStorage.removeItem("currentAmount");
      
      // Refresh to update UI
      refresh();
      
    } catch (err) {
      console.error("Payment error:", err);
      alert("Payment Failed. Please try again.");
      setPaymentStatus("failed");
    }
  }, 1500);
};

  const getPaymentQRData = () => {
  const method = paymentMethods.find(m => m.id === selectedPaymentMethod);
  const amount = paymentType === "add" ? fundAmount : withdrawAmount;
  const upiId = "9398223272@superyes"; // Your working UPI ID
  
  // Standard UPI QR format that ALL UPI apps recognize
  // Format: pay?pa=UPI_ID&pn=PAYEE_NAME&am=AMOUNT&cu=INR&tn=NOTE
  const upiUrl = `pay?pa=${upiId}&pn=CryptoApp&am=${amount}&cu=INR&tn=Payment%20for%20Crypto%20Wallet`;
  
  return upiUrl;
};  

  // ========== CHART FUNCTION ==========
  const fetchChartData = async (coinId, days = 7) => {
    try {
      const response = await axios.get(
        `https://api.coingecko.com/api/v3/coins/${coinId}/market_chart`,
        {
          params: {
            vs_currency: currency,
            days: days,
            interval: days === 1 ? 'hourly' : 'daily'
          }
        }
      );
      
      const formattedData = response.data.prices.map(([timestamp, price]) => ({
        date: new Date(timestamp).toLocaleDateString(),
        price: price,   // already in selected currency
        time: new Date(timestamp).toLocaleTimeString()
      }));
      
      setChartData(formattedData);
    } catch (err) {
      console.log("Chart fetch error:", err);
    }
  };

  // ========== REAL-TIME CANDLESTICK CHART FUNCTIONS ==========
  const getBinanceInterval = (interval) => {
    const intervalMap = {
      '1m': '1m',
      '5m': '5m', 
      '15m': '15m',
      '1h': '1h',
      '4h': '4h',
      '1d': '1d'
    };
    return intervalMap[interval] || '1m';
  };

  const getBinanceSymbol = (symbol) => {
    const symbolMap = {
      'bitcoin': 'BTCUSDT',
      'ethereum': 'ETHUSDT',
      'solana': 'SOLUSDT',
      'ripple': 'XRPUSDT',
      'cardano': 'ADAUSDT',
      'dogecoin': 'DOGEUSDT',
      'polkadot': 'DOTUSDT',
      'litecoin': 'LTCUSDT',
      'binancecoin': 'BNBUSDT',
      'tron': 'TRXUSDT',
      'avalanche-2': 'AVAXUSDT',
      'shiba-inu': 'SHIBUSDT',
      'chainlink': 'LINKUSDT'
    };
    return symbolMap[symbol] || null;
  };

  const fetchHistoricalData = async (symbol, interval) => {
    setIsChartLoading(true);
    try {
      const binanceSymbol = getBinanceSymbol(symbol);
      if (!binanceSymbol) {
        console.error(`No Binance symbol mapping for ${symbol}`);
        setIsChartLoading(false);
        return [];
      }
      
      const response = await axios.get(`https://api.binance.com/api/v3/klines`, {
        params: {
          symbol: binanceSymbol,
          interval: getBinanceInterval(interval),
          limit: 100
        }
      });
      
      if (!response.data || response.data.length === 0) {
        console.error("No data received from Binance");
        return [];
      }
      
      const formattedData = response.data.map(candle => ({
        time: candle[0] / 1000,
        open: parseFloat(candle[1]),
        high: parseFloat(candle[2]),
        low: parseFloat(candle[3]),
        close: parseFloat(candle[4]),
        volume: parseFloat(candle[5])
      }));
      
      console.log(`Formatted ${formattedData.length} candles for ${symbol}`);
      setOhlcData(formattedData);
      return formattedData;
    } catch (err) {
      console.error("Error fetching historical data:", err);
      return [];
    } finally {
      setIsChartLoading(false);
    }
  };

  const initWebSocket = (symbol, interval) => {
    if (wsConnection) {
      wsConnection.close();
    }
    
    const binanceSymbol = getBinanceSymbol(symbol);
    if (!binanceSymbol) {
      console.error(`Cannot open WebSocket: No symbol mapping for ${symbol}`);
      return null;
    }
    
    const wsSymbol = binanceSymbol.toLowerCase().replace('usdt', '');
    const wsInterval = getBinanceInterval(interval);
    const wsUrl = `wss://stream.binance.com:9443/ws/${wsSymbol}usdt@kline_${wsInterval}`;
    const ws = new WebSocket(wsUrl);
    
    ws.onopen = () => {
      console.log(`WebSocket connected for ${symbol} at ${interval} interval`);
    };
    
    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      const candle = data.k;
      
      if (candle) {
        const updatedCandle = {
          time: candle.t / 1000,
          open: parseFloat(candle.o),
          high: parseFloat(candle.h),
          low: parseFloat(candle.l),
          close: parseFloat(candle.c),
          volume: parseFloat(candle.v)
        };
        
        setOhlcData(prevData => {
          const newData = [...prevData];
          if (newData.length > 0 && newData[newData.length - 1].time === updatedCandle.time) {
            newData[newData.length - 1] = updatedCandle;
          } else if (candle.x === true) {
            newData.push(updatedCandle);
            if (newData.length > 500) newData.shift();
          }
          return newData;
        });
        
        if (candlestickSeriesRef.current) {
          candlestickSeriesRef.current.update(updatedCandle);
        }
      }
    };
    
    ws.onerror = (error) => {
      console.log("WebSocket error:", error);
    };
    
    ws.onclose = () => {
      console.log("WebSocket disconnected");
    };
    
    setWsConnection(ws);
    return ws;
  };

  // Load lightweight-charts dynamically
  useEffect(() => {
    const loadLightweightCharts = async () => {
      try {
        const module = await import('lightweight-charts');
        createChart = module.createChart;
        setChartLibLoaded(true);
        console.log('Lightweight charts loaded successfully');
      } catch (err) {
        console.error('Failed to load lightweight-charts:', err);
      }
    };
    loadLightweightCharts();
  }, []);

  // Function to create or update the chart
  const createChartInstance = useCallback(() => {
    if (!chartContainerRef.current || !createChart || !chartLibLoaded) return;
    
    try {
      // Clean up old chart
      if (chartInstance.current) {
        chartInstance.current.remove();
        chartInstance.current = null;
        candlestickSeriesRef.current = null;
      }
      
      const container = chartContainerRef.current;
      const width = container.clientWidth;
      const height = 500;
      
      if (width === 0) {
        console.warn("Chart container has zero width, retrying...");
        setTimeout(createChartInstance, 100);
        return;
      }
      
      chartInstance.current = createChart(container, {
        width: width,
        height: height,
        layout: {
          backgroundColor: darkMode ? '#1e222d' : '#ffffff',
          textColor: darkMode ? '#d1d4dc' : '#191919',
        },
        grid: {
          vertLines: { color: darkMode ? '#2a2e39' : '#e0e0e0' },
          horzLines: { color: darkMode ? '#2a2e39' : '#e0e0e0' },
        },
        crosshair: { mode: 0 },
        rightPriceScale: { borderColor: darkMode ? '#2a2e39' : '#e0e0e0' },
        timeScale: {
          borderColor: darkMode ? '#2a2e39' : '#e0e0e0',
          timeVisible: true,
          secondsVisible: false,
        },
      });
      
      const candlestickSeries = chartInstance.current.addCandlestickSeries({
        upColor: '#26a69a',
        downColor: '#ef5350',
        borderVisible: false,
        wickUpColor: '#26a69a',
        wickDownColor: '#ef5350',
      });
      candlestickSeriesRef.current = candlestickSeries;
      
      if (ohlcData && ohlcData.length > 0) {
        candlestickSeries.setData(ohlcData);
        chartInstance.current.timeScale().fitContent();
      }
      
      console.log("Chart created successfully with dimensions", width, height);
    } catch (err) {
      console.error("Error creating chart:", err);
    }
  }, [darkMode, ohlcData, chartLibLoaded]);

  // Initialize chart when modal opens and container is ready
  useEffect(() => {
    if (!showRealtimeChartModal || !chartContainerRef.current || !chartLibLoaded) return;
    
    // Small delay to ensure DOM is fully rendered
    const timer = setTimeout(() => {
      createChartInstance();
    }, 150);
    
    return () => {
      clearTimeout(timer);
    };
  }, [showRealtimeChartModal, chartLibLoaded, createChartInstance]);
  // Debug chart loading
useEffect(() => {
  console.log('=== CHART DEBUG ===');
  console.log('showRealtimeChartModal:', showRealtimeChartModal);
  console.log('selectedChartCoin:', selectedChartCoin);
  console.log('chartLibLoaded:', chartLibLoaded);
  console.log('chartContainerRef.current:', chartContainerRef.current);
  console.log('ohlcData length:', ohlcData.length);
  console.log('createChart function:', typeof createChart);
}, [showRealtimeChartModal, selectedChartCoin, chartLibLoaded, ohlcData]);

  // Handle window resize
  useEffect(() => {
    const handleResize = () => {
      if (chartInstance.current && chartContainerRef.current) {
        const width = chartContainerRef.current.clientWidth;
        if (width > 0) {
          chartInstance.current.applyOptions({ width: width });
        }
      }
    };
    
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Update chart when OHLC data changes
  useEffect(() => {
    if (candlestickSeriesRef.current && ohlcData.length > 0) {
      candlestickSeriesRef.current.setData(ohlcData);
      if (chartInstance.current) {
        chartInstance.current.timeScale().fitContent();
      }
    }
  }, [ohlcData]);

  // Handle interval change for real-time chart
  const handleIntervalChange = async (newInterval) => {
    setSelectedInterval(newInterval);
    if (selectedChartCoin) {
      if (wsConnection) {
        wsConnection.close();
      }
      setIsChartLoading(true);
      const historicalData = await fetchHistoricalData(selectedChartCoin.id, newInterval);
      if (candlestickSeriesRef.current && historicalData.length > 0) {
        candlestickSeriesRef.current.setData(historicalData);
        if (chartInstance.current) {
          chartInstance.current.timeScale().fitContent();
        }
      }
      initWebSocket(selectedChartCoin.id, newInterval);
    }
  };

  // ========== REAL-TIME PRICE UPDATE FUNCTION ==========
  // ========== REAL-TIME PRICE UPDATE FUNCTION ==========
const refresh = useCallback(async () => {
  console.log("Refresh called - Loading data from localStorage");
  
  if (user?.email) {
    // Load portfolio from localStorage
    const savedPortfolio = localStorage.getItem(`crypto_portfolio_${user.email}`);
    if (savedPortfolio) {
      const parsedPortfolio = JSON.parse(savedPortfolio);
      console.log("Loaded portfolio:", parsedPortfolio);
      setPortfolio(parsedPortfolio);
    } else {
      // If no portfolio exists, initialize empty array
      setPortfolio([]);
    }
    
    // Load activity from localStorage
    const savedActivity = localStorage.getItem(`crypto_activity_${user.email}`);
    if (savedActivity) {
      const parsedActivity = JSON.parse(savedActivity);
      console.log("Loaded activity:", parsedActivity);
      setActivity(parsedActivity);
    }
    
    // Load user balance from localStorage
    const storedUsers = JSON.parse(localStorage.getItem("crypto_users") || "[]");
    const currentUser = storedUsers.find(u => u.email === user.email);
    if (currentUser && currentUser.balance !== undefined) {
      setStaticBalance(currentUser.balance);
      const rate = currencyRates[currency] || 1;
      setConvertedBalance(currentUser.balance * rate);
      setUser(prev => ({ ...prev, balance: currentUser.balance }));
    }
    
    // Check if there's a pending refresh flag
    const needRefresh = localStorage.getItem(`need_refresh_${user.email}`);
    if (needRefresh === "true") {
      console.log("Pending refresh detected, reloading...");
      localStorage.removeItem(`need_refresh_${user.email}`);
      // Force reload portfolio again
      const updatedPortfolio = localStorage.getItem(`crypto_portfolio_${user.email}`);
      if (updatedPortfolio) {
        setPortfolio(JSON.parse(updatedPortfolio));
      }
    }
  }
}, [user?.email, currency]);
// Function to update wallet address for a user
const updateUserWalletAddress = (userEmail, coinType, newAddress) => {
  const users = JSON.parse(localStorage.getItem("crypto_users") || "[]");
  const userIndex = users.findIndex(u => u.email === userEmail);
  
  if (userIndex !== -1) {
    if (!users[userIndex].wallet) {
      users[userIndex].wallet = {};
    }
    users[userIndex].wallet[coinType] = newAddress;
    localStorage.setItem("crypto_users", JSON.stringify(users));
    
    // If this is the current user, update the state
    if (user?.email === userEmail) {
      setUser(prev => ({
        ...prev,
        wallet: { ...prev.wallet, [coinType]: newAddress }
      }));
    }
    
    alert(`✅ Updated ${coinType.toUpperCase()} address for ${userEmail}`);
    return true;
  }
  alert(`❌ User ${userEmail} not found`);
  return false;
};

  // ========== REFRESH FUNCTION ==========
  const manualRefreshPrices = useCallback(async () => {
  if (isRefreshing || apiCooldown) return;
  
  const now = Date.now();
  if (now - lastApiCall < 15000) {
    console.log("Please wait before refreshing");
    return;
  }
  
  setIsRefreshing(true);
  setLastApiCall(now);
  
  try {
    const timestamp = Date.now();
    const res = await axios.get(`https://api.coingecko.com/api/v3/coins/markets?vs_currency=${currency}&order=market_cap_desc&per_page=${limit}&page=${page}&sparkline=false&_=${timestamp}`, {
      timeout: 10000
    });
    setCoins(res.data);
    setLastPriceUpdate(new Date());
  } catch (err) {
    console.log("Manual refresh error:", err);
    if (err.response?.status === 429) {
      console.log("Rate limited, using cached data");
    }
  } finally {
    setIsRefreshing(false);
  }
}, [currency, page, limit, isRefreshing, apiCooldown, lastApiCall]);

  // ========== HELPER FUNCTIONS ==========
  const handleAmountChange = (coinId, value) => {
    setAmounts(prev => ({
      ...prev,
      [coinId]: value
    }));
  };

  const handleSellAmount = (coinId, value) => {
    setSellAmounts({
      ...sellAmounts,
      [coinId]: value
    });
  };

  const toggleWalletVisibility = (coin) => {
    if (visibleWallet === coin) {
      setVisibleWallet(null);
    } else {
      setVisibleWallet(coin);
    }
  };

  const maskAddress = (address) => {
    if (!address) return "••••••••••••••••";
    if (address.length <= 12) return "••••••••";
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };
  

  // ========== AUTH FUNCTIONS ==========
  const login = async () => {
  try {
    // Try to login via backend
    const res = await axios.post("http://localhost:5000/auth/login", {
      email,
      password
    });

    const userData = res.data.user;
    
    // CRITICAL: Load data from localStorage first
    const storedUsers = JSON.parse(localStorage.getItem("crypto_users") || "[]");
    const localUser = storedUsers.find(u => u.email === email);
    
    // Use localStorage data (has latest balance)
    if (localUser) {
      userData.balance = localUser.balance;
      userData.wallet = localUser.wallet || userData.wallet;
      console.log("Loaded balance from localStorage:", localUser.balance);
    }
    
    // Load portfolio from localStorage
    const savedPortfolio = localStorage.getItem(`crypto_portfolio_${email}`);
    if (savedPortfolio) {
      const portfolioData = JSON.parse(savedPortfolio);
      setPortfolio(portfolioData);
      console.log("Loaded portfolio:", portfolioData);
    } else {
      setPortfolio([]);
    }
    
    // Load activity from localStorage
    const savedActivity = localStorage.getItem(`crypto_activity_${email}`);
    if (savedActivity) {
      const activityData = JSON.parse(savedActivity);
      setActivity(activityData);
      console.log("Loaded activity:", activityData);
    } else {
      setActivity([]);
    }
    
    if (!userData.createdAt) {
      userData.createdAt = new Date().toISOString();
    }
    
    setUser(userData);
    setLoggedIn(true);
    
    // Update balance states
    setStaticBalance(userData.balance);
    const rate = currencyRates[currency] || 1;
    setConvertedBalance(userData.balance * rate);
    
    setCoins([]);
    loadSettings();
    
    console.log("✅ Login successful! Balance:", userData.balance);
    
  } catch (err) {
    console.error("Login error:", err);
    alert(t('loginFailed'));
  }
};

  const register = async () => {
  try {
    if (!username || !email || !password) {
      alert(t('allFieldsRequired'));
      return;
    }

    const registrationData = {
      username,
      email,
      password,
      balance: 10000, // Starting balance
      createdAt: new Date().toISOString(),
      wallet: {
        bitcoin: `bc1q${Math.random().toString(36).substring(2, 15)}`,
        ethereum: `0x${Math.random().toString(36).substring(2, 15)}`,
        solana: `${Math.random().toString(36).substring(2, 15)}`
      }
    };

    await axios.post("http://localhost:5000/auth/register", registrationData);
    
    // Also save to localStorage
    const storedUsers = JSON.parse(localStorage.getItem("crypto_users") || "[]");
    storedUsers.push(registrationData);
    localStorage.setItem("crypto_users", JSON.stringify(storedUsers));

    alert(t('registeredSuccess'));
    setIsRegister(false);
  } catch (error) {
    console.log("Registration error:", error);
    alert(t('registerFailed'));
  }
};

  const logout = () => {
  setUser(null);
  setLoggedIn(false);
  setPortfolio([]);
  setActivity([]);
  setCoins([]);
  // DON'T clear localStorage - data persists for next login
  // DON'T close WebSocket if you want to keep data
  if (wsConnection) {
    wsConnection.close();
  }
};

  // ========== SETTINGS FUNCTIONS ==========

  const loadSettings = () => {
    setCurrency(localStorage.getItem("preferredCurrency") || "usd");
    setAutoRefresh(Number(localStorage.getItem("autoRefresh")) || 30);
    setPrivacyMode(localStorage.getItem("privacyMode") === "true");
    setLanguage(localStorage.getItem("language") || "en");
    setSessionTimeout(Number(localStorage.getItem("sessionTimeout")) || 30);
    setSoundAlerts(localStorage.getItem("soundAlerts") !== "false");
    
    const savedAlerts = localStorage.getItem("priceAlerts");
    if (savedAlerts) setPriceAlerts(JSON.parse(savedAlerts));
    
    const savedPriceInterval = localStorage.getItem("priceUpdateInterval");
    if (savedPriceInterval) setPriceUpdateInterval(Number(savedPriceInterval));
  };

  // 1. Change Currency
  const changeCurrency = async (newCurrency) => {
    setCurrency(newCurrency);
    localStorage.setItem("preferredCurrency", newCurrency);
    
    if (loggedIn) {
      try {
        const res = await axios.get(`http://localhost:5000/coins?currency=${newCurrency}&page=${page}&limit=${limit}`);
        setCoins(res.data);
      } catch (err) {
        console.log("Currency update error:", err);
      }
    }
    
    if (notifications) {
      alert(`💱 ${t('displayCurrency')} ${t('changedTo') || 'changed to'} ${newCurrency.toUpperCase()}`);
    }
  };

  // 2. Add Price Alert
  const addPriceAlert = () => {
    if (!alertCoin || !alertPrice) {
      alert(t('allFieldsRequired'));
      return;
    }
    
    const newAlert = {
      id: Date.now(),
      coinId: alertCoin,
      targetPrice: Number(alertPrice),
      createdAt: new Date().toISOString(),
      triggered: false
    };
    
    const updatedAlerts = [...priceAlerts, newAlert];
    setPriceAlerts(updatedAlerts);
    localStorage.setItem("priceAlerts", JSON.stringify(updatedAlerts));
    
    setAlertCoin("");
    setAlertPrice("");
    setShowAlertModal(false);
    
    if (notifications) {
      alert(`🔔 ${t('setAlert')} ${alertCoin} ${t('at') || 'at'} ${formatPrice(alertPrice)}`);
    }
  };

  // 3. Remove Price Alert
  const removePriceAlert = (alertId) => {
    const updatedAlerts = priceAlerts.filter(a => a.id !== alertId);
    setPriceAlerts(updatedAlerts);
    localStorage.setItem("priceAlerts", JSON.stringify(updatedAlerts));
    
    if (notifications) {
      alert(t('alertRemoved') || "Alert removed");
    }
  };

  // 4. Check Price Alerts
  const checkPriceAlerts = useCallback(() => {
    priceAlerts.forEach(alert => {
      if (!alert.triggered) {
        const coin = coins.find(c => c.id === alert.coinId);
        if (coin && coin.current_price >= alert.targetPrice) {
          alert(`🚨 ${t('priceAlert') || 'PRICE ALERT!'} ${alert.coinId} ${t('reached') || 'reached'} ${formatPrice(coin.current_price)}`);
          
          if (soundAlerts) {
            const audio = new Audio("https://www.soundjay.com/misc/sounds/bell-ringing-05.mp3");
            audio.play().catch(e => console.log("Audio play failed"));
          }
          
          const updatedAlerts = priceAlerts.map(a => 
            a.id === alert.id ? { ...a, triggered: true } : a
          );
          setPriceAlerts(updatedAlerts);
          localStorage.setItem("priceAlerts", JSON.stringify(updatedAlerts));
        }
      }
    });
  }, [coins, priceAlerts, soundAlerts, formatPrice, t]);

  // 5. Auto Refresh Setup (Portfolio data)
  useEffect(() => {
  if (loggedIn && autoRefresh > 0) {  // autoRefresh is 0, so this never runs
    const interval = setInterval(() => {
      refresh();
    }, autoRefresh * 1000);
    return () => clearInterval(interval);
  }
}, [loggedIn, autoRefresh, refresh]);

  // WebSocket for real-time prices (instant updates)
  useEffect(() => {
    if (!loggedIn || coins.length === 0) return;
    
    const topCoinIds = coins.slice(0, 20).map(c => c.id);
    const ws = new WebSocket('wss://stream.binance.com:9443/ws');
    
    ws.onopen = () => {
      console.log('WebSocket connected for real-time prices');
      const subscribeMsg = {
        method: "SUBSCRIBE",
        params: topCoinIds.map(id => `${id}usdt@ticker`),
        id: 1
      };
      ws.send(JSON.stringify(subscribeMsg));
    };
    
    ws.onmessage = (event) => {
  try {
    const data = JSON.parse(event.data);
    if (data.c && data.s) {
      const coinId = data.s.toLowerCase().replace('usdt', '');
      const newPrice = parseFloat(data.c);
      
      setCoins(prevCoins => 
        prevCoins.map(coin => 
          coin.id === coinId ? { ...coin, current_price: newPrice } : coin
        )
      );
      // ✅ NO refresh() call here - GOOD
    }
  } catch (err) {}
};
    
    ws.onerror = (error) => {
      console.log('WebSocket error:', error);
    };
    
    return () => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.close();
      }
    };
  }, [loggedIn, coins.length]);

  // 6. Auto Price Refresh Setup (Market prices)
  useEffect(() => {
    if (loggedIn && priceUpdateInterval > 0) {
      const interval = setInterval(() => {
        manualRefreshPrices();
      }, priceUpdateInterval);
      
      return () => clearInterval(interval);
    }
  }, [loggedIn, priceUpdateInterval, manualRefreshPrices]);

  // 7. Session Timeout
  // 7. Session Timeout
useEffect(() => {
  if (loggedIn && sessionTimeout > 0) {
    const timeout = setTimeout(() => {
      alert(`⚠️ ${t('sessionTimeoutLabel')} ${t('after') || 'after'} ${sessionTimeout} ${t('minutes')}`);
      logout();
    }, sessionTimeout * 60 * 1000);
    
    const resetTimer = () => {
      clearTimeout(timeout);
    };
    
    window.addEventListener('mousemove', resetTimer);
    window.addEventListener('keypress', resetTimer);
    
    return () => {
      clearTimeout(timeout);
      window.removeEventListener('mousemove', resetTimer);
      window.removeEventListener('keypress', resetTimer);
    };
  }
}, [loggedIn, sessionTimeout, t, logout]); // Added 'logout' to dependencies

  // 8. Export Data
  const exportData = async () => {
    if (exportFormat === "csv") {
      let csvContent = "Type,Coin,Amount,Price,Date,Status\n";
      
      activity.forEach(item => {
        csvContent += `${item.type},${item.coinId || '-'},${item.amount},${item.price || '-'},${new Date(item.date).toLocaleString()},completed\n`;
      });
      
      const blob = new Blob([csvContent], { type: "text/csv" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `crypto_activity_${new Date().toISOString()}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      
    } else if (exportFormat === "pdf") {
      const printWindow = window.open('', '_blank');
      printWindow.document.write(`
        <html>
          <head><title>Crypto Activity Report</title></head>
          <body>
            <h1>Crypto Activity Report</h1>
            <p>Date: ${new Date().toLocaleString()}</p>
            <p>User: ${user?.username}</p>
            <p>Email: ${user?.email}</p>
            <h2>Activity History</h2>
            <table border="1" cellpadding="5">
              <thead>
                <tr><th>Type</th><th>Coin</th><th>Amount</th><th>Price</th><th>Date</th></tr>
              </thead>
              <tbody>
                ${activity.map(item => `
                  <tr>
                    <td>${item.type}</td>
                    <td>${item.coinId || '-'}</td>
                    <td>${item.amount}</td>
                    <td>${item.price || '-'}</td>
                    <td>${new Date(item.date).toLocaleString()}</td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
            <h2>Holdings</h2>
            <table border="1" cellpadding="5">
              <thead><tr><th>Coin</th><th>Amount</th><th>Current Value</th></tr></thead>
              <tbody>
                ${portfolio.filter(p => p.amount > 0).map(p => {
                  const coin = coins.find(c => c.id === p.coinId);
                  const value = coin ? p.amount * coin.current_price : 0;
                  return `<tr><td>${p.coinId}</td><td>${p.amount}</td><td>${formatPrice(value)}</td></tr>`;
                }).join('')}
              </tbody>
            </table>
          </body>
        </html>
      `);
      printWindow.document.close();
      printWindow.print();
    }
    
    if (notifications) {
      alert(`📄 ${t('exportData')} ${t('as') || 'as'} ${exportFormat.toUpperCase()}`);
    }
  };

  // 9. Toggle 2FA
  const toggleTwoFactor = () => {
    setShow2FAModal(true);
  };

  const verifyTwoFactor = () => {
    if (twoFactorCode === "123456") {
      setTwoFactorEnabled(true);
      localStorage.setItem("twoFactorEnabled", "true");
      setShow2FAModal(false);
      setTwoFactorCode("");
      alert("✅ " + t('twoFactorAuth') + " " + (t('enabled') || "enabled"));
    } else {
      alert("❌ " + t('invalidCode') || "Invalid code. Please try again.");
    }
  };

  const disableTwoFactor = () => {
    setTwoFactorEnabled(false);
    localStorage.setItem("twoFactorEnabled", "false");
    alert(t('twoFactorAuth') + " " + (t('disabled') || "disabled"));
  };

  // 10. Change Language
  const changeLanguage = (lang) => {
    setLanguage(lang);
    localStorage.setItem("language", lang);
    
    if (notifications) {
      alert(`🌐 ${t('languageSettings')} ${t('changedTo') || 'changed to'} ${lang.toUpperCase()}`);
    }
  };

  // 11. Toggle Privacy Mode
  const togglePrivacyMode = () => {
    setPrivacyMode(!privacyMode);
    localStorage.setItem("privacyMode", !privacyMode);
    
    if (notifications) {
      alert(privacyMode ? "👁️ " + (t('privacyModeOff')) : "🙈 " + (t('privacyModeOn')));
    }
  };

  // BALANCE ANIMATION
  
  
  useEffect(() => {
    document.body.className = darkMode ? "dark" : "light";
  }, [darkMode]);

  // Check price alerts periodically
  useEffect(() => {
    if (loggedIn && priceAlerts.length > 0) {
      const interval = setInterval(checkPriceAlerts, 10000);
      return () => clearInterval(interval);
    }
  }, [loggedIn, priceAlerts, checkPriceAlerts]);

  // FETCH DATA
  useEffect(() => {
    if (loggedIn && userId) {
      axios
      .get(`http://localhost:5000/coins?currency=${currency}&page=${page}&limit=${limit}`)
      .then(res => setCoins(res.data))

      refresh();
    }
  }, [loggedIn, userId, page, limit, currency, refresh, coins]);

  const buyCoin = async (coin) => {
  console.log("=== BUY COIN STARTED ===");
  
  const amount = amounts[coin.id];

  if (!amount || Number(amount) <= 0) {
    alert(t('enterValidAmount'));
    return;
  }

  const buyAmount = Number(amount);
  const totalCost = buyAmount * coin.current_price;
  
  // Check if user has sufficient balance
  const currentBalance = user?.balance || 0;
  
  if (currentBalance < totalCost) {
    alert(`❌ Insufficient balance! Need ${currencySymbols[currency]}${totalCost.toFixed(2)} but you have ${currencySymbols[currency]}${currentBalance.toFixed(2)}`);
    return;
  }

  try {
    // 1. Calculate new balance
    const newBalance = currentBalance - totalCost;
    console.log(`New Balance: ${newBalance}`);
    
    // 2. Update portfolio (holdings)
    let newPortfolio = [...portfolio];
    const existingIndex = newPortfolio.findIndex(p => p.coinId === coin.id);
    
    if (existingIndex !== -1) {
      // Update existing holding
      const existing = newPortfolio[existingIndex];
      const newAmount = existing.amount + buyAmount;
      const newAvgPrice = ((existing.amount * existing.avgPrice) + (buyAmount * coin.current_price)) / newAmount;
      newPortfolio[existingIndex] = { ...existing, amount: newAmount, avgPrice: newAvgPrice };
      console.log(`Updated existing holding: ${newAmount}`);
    } else {
      // Add new holding
      newPortfolio.push({
        _id: Date.now(),
        coinId: coin.id,
        amount: buyAmount,
        avgPrice: coin.current_price
      });
      console.log(`Added new holding: ${buyAmount} ${coin.id}`);
    }
    
    // 3. Add to activity
    const newActivity = {
      _id: Date.now(),
      type: "buy",
      coinId: coin.id,
      amount: buyAmount,
      price: coin.current_price,
      total: totalCost,
      date: new Date().toISOString()
    };
    
    // 4. Update ALL states - IMPORTANT: Update balance FIRST
    const updatedUser = { ...user, balance: newBalance };
    
    setUser(updatedUser);
    setPortfolio(newPortfolio);
    setActivity(prev => [newActivity, ...prev]);
    
    // 5. Update staticBalance AND convertedBalance directly
    setStaticBalance(newBalance);
    const rate = currencyRates[currency] || 1;
    const newConvertedBalance = newBalance * rate;
    setConvertedBalance(newConvertedBalance);
    
    console.log(`Updated balances - Static: ${newBalance}, Converted: ${newConvertedBalance}`);
    
    // 6. Save to localStorage
    const storedUsers = JSON.parse(localStorage.getItem("crypto_users") || "[]");
    const userIndex = storedUsers.findIndex(u => u.email === user?.email);
    if (userIndex !== -1) {
      storedUsers[userIndex].balance = newBalance;
      localStorage.setItem("crypto_users", JSON.stringify(storedUsers));
    }
    
    localStorage.setItem(`crypto_portfolio_${user?.email}`, JSON.stringify(newPortfolio));
    localStorage.setItem(`crypto_activity_${user?.email}`, JSON.stringify([newActivity, ...activity]));
    
    alert(`✅ Bought ${buyAmount} ${coin.name} for ${currencySymbols[currency]}${totalCost.toFixed(2)}!\nNew Balance: ${currencySymbols[currency]}${newConvertedBalance.toFixed(2)}`);
    
    // Clear the input amount
    setAmounts(prev => ({ ...prev, [coin.id]: "" }));
    
  } catch (err) {
    console.error("Buy error:", err);
    alert(t('buyFailed'));
  }
};
  
 const sellCoin = async (item) => {
  const amount = sellAmounts[item.coinId];

  if (!amount || Number(amount) <= 0) {
    alert("Enter valid sell amount");
    return;
  }

  const sellAmount_num = Number(amount);
  
  if (sellAmount_num > item.amount) {
    alert(`❌ You only have ${item.amount} ${item.coinId} to sell`);
    return;
  }

  const coinData = coins.find(c => c.id === item.coinId);
  if (!coinData) {
    alert("Price not found");
    return;
  }

  const totalValue = sellAmount_num * coinData.current_price;
  const currentBalance = user?.balance || 0;
  const newBalance = currentBalance + totalValue;

  try {
    let newPortfolio = [...portfolio];
    const existingIndex = newPortfolio.findIndex(p => p.coinId === item.coinId);
    
    if (existingIndex !== -1) {
      const remainingAmount = newPortfolio[existingIndex].amount - sellAmount_num;
      if (remainingAmount <= 0.001) {
        newPortfolio.splice(existingIndex, 1);
      } else {
        newPortfolio[existingIndex] = { ...newPortfolio[existingIndex], amount: remainingAmount };
      }
    }
    
    const newActivity = {
      _id: Date.now(),
      type: "sell",
      coinId: item.coinId,
      amount: sellAmount_num,
      price: coinData.current_price,
      total: totalValue,
      date: new Date().toISOString()
    };
    
    const updatedUser = { ...user, balance: newBalance };
    
    setUser(updatedUser);
    setPortfolio(newPortfolio);
    setActivity(prev => [newActivity, ...prev]);
    
    // Update both balances
    setStaticBalance(newBalance);
    const rate = currencyRates[currency] || 1;
    const newConvertedBalance = newBalance * rate;
    setConvertedBalance(newConvertedBalance);
    
    // Save to localStorage
    const storedUsers = JSON.parse(localStorage.getItem("crypto_users") || "[]");
    const userIndex = storedUsers.findIndex(u => u.email === user?.email);
    if (userIndex !== -1) {
      storedUsers[userIndex].balance = newBalance;
      localStorage.setItem("crypto_users", JSON.stringify(storedUsers));
    }
    
    localStorage.setItem(`crypto_portfolio_${user?.email}`, JSON.stringify(newPortfolio));
    localStorage.setItem(`crypto_activity_${user?.email}`, JSON.stringify([newActivity, ...activity]));
    
    alert(`✅ Sold ${sellAmount_num} ${item.coinId.toUpperCase()} for ${currencySymbols[currency]}${totalValue.toFixed(2)}!\nNew Balance: ${currencySymbols[currency]}${newConvertedBalance.toFixed(2)}`);
    
    setSellAmounts(prev => ({ ...prev, [item.coinId]: "" }));
    
  } catch (err) {
    console.error("Sell error:", err);
    alert("Sell failed");
  }
};

  // THEME TOGGLE
  const toggleTheme = () => {
    setDarkMode(!darkMode);
    if (notifications) {
      alert(darkMode ? "☀️ " + t('lightMode') + " " + (t('activated') || "activated") : "🌙 " + t('darkMode') + " " + (t('activated') || "activated"));
    }
  };

// ADD FUNDS
// ADD FUNDS - Only opens modal, NO API call here
const addFunds = () => {
  if (!fundAmount || Number(fundAmount) <= 0) {
    alert(t('enterValidAmount'));
    return;
  }
  setPaymentType("add");
  setPaymentUPI("");
  setPaymentReference("");
  setPaymentStatus("pending");
  setShowPaymentModal(true);
  console.log("showPaymentModal set to true");
};

// WITHDRAW - Only opens modal, NO API call here
const withdrawFunds = () => {
  if (!withdrawAmount || Number(withdrawAmount) <= 0) {
    alert(t('enterValidAmount'));
    return;
  }
  setPaymentType("withdraw");
  setPaymentUPI("");
  setPaymentReference("");
  setPaymentStatus("pending");
  setShowPaymentModal(true);
};
  
  // TRANSFER
  // TRANSFER - UPDATED WORKING VERSION
// TRANSFER - Complete working version with holdings and balance update
// TRANSFER - Fixed wallet address matching
// TRANSFER - Improved wallet address matching
const transferCoin = async () => {
  if (!address || !transferAmount || Number(transferAmount) <= 0) {
    alert(t('enterValidData'));
    return;
  }

  const amount = Number(transferAmount);
  const coinId = selectedCoin;
  
  // Check if user has enough balance of this coin
  const userHolding = portfolio.find(p => p.coinId === coinId);
  
  if (!userHolding || userHolding.amount < amount) {
    alert(`❌ Insufficient ${coinId.toUpperCase()} balance! You have ${userHolding?.amount || 0} ${coinId.toUpperCase()}`);
    return;
  }

  try {
    const storedUsers = JSON.parse(localStorage.getItem("crypto_users") || "[]");
    let receiverUser = null;
    let transferMethod = "";
    let matchedWalletAddress = "";

    // Clean the input address (remove spaces, trim)
    const cleanAddress = address.trim();
    
    // METHOD 1: Check if address is an Email
    if (cleanAddress.includes('@')) {
      receiverUser = storedUsers.find(u => u.email === cleanAddress);
      transferMethod = "email";
    }
    
    // METHOD 2: Check if address is a Username
    if (!receiverUser) {
      receiverUser = storedUsers.find(u => u.username === cleanAddress);
      transferMethod = "username";
    }
    
    // METHOD 3: Check if address is a Wallet Address (Case insensitive, partial match allowed)
    // METHOD 3: Check if address is a Wallet Address
if (!receiverUser) {
  for (const user of storedUsers) {
    if (user.wallet) {
      // Check ALL wallet types
      const wallets = user.wallet;
      const match = Object.values(wallets).find(walletAddr => 
        walletAddr && walletAddr.toLowerCase() === cleanAddress.toLowerCase()
      );
      if (match) {
        receiverUser = user;
        transferMethod = "wallet";
        matchedWalletAddress = match;
        console.log(`Found user ${user.email} by wallet address: ${match}`);
        break;
      }
    }
  }
}
    
    if (!receiverUser) {
      // Show detailed error with available wallet addresses
      const otherUsers = storedUsers.filter(u => u.email !== user?.email);
      let userList = "";
      
      otherUsers.forEach(u => {
        userList += `\n📧 ${u.email}\n`;
        if (u.wallet?.bitcoin) userList += `   ₿ BTC: ${u.wallet.bitcoin.substring(0, 20)}...\n`;
        if (u.wallet?.ethereum) userList += `   Ξ ETH: ${u.wallet.ethereum.substring(0, 20)}...\n`;
        if (u.wallet?.solana) userList += `   ◎ SOL: ${u.wallet.solana.substring(0, 20)}...\n`;
      });
      
      alert(`❌ User not found with address: "${cleanAddress.substring(0, 30)}..."\n\n💡 You can transfer by:\n• Email (e.g., vignesh@crypto.com)\n• Username\n• Full Wallet Address\n\n📋 Available users with wallet addresses:\n${userList}\n\n⚠️ Make sure you copy the COMPLETE wallet address from the receiver's wallet section.`);
      return;
    }
    
    // Prevent self-transfer
    if (receiverUser.email === user?.email) {
      alert(`❌ You cannot transfer to yourself!`);
      return;
    }
    
    // Get current price of the coin
    const coinData = coins.find(c => c.id === coinId);
    const currentPrice = coinData?.current_price || 0;
    const transferValue = amount * currentPrice;
    
    const displayAddress = matchedWalletAddress || cleanAddress;
    
    // Update sender's portfolio
    let senderPortfolio = [...portfolio];
    const senderIndex = senderPortfolio.findIndex(p => p.coinId === coinId);
    
    if (senderIndex !== -1) {
      const newAmount = senderPortfolio[senderIndex].amount - amount;
      if (newAmount <= 0.0001) {
        senderPortfolio.splice(senderIndex, 1);
      } else {
        senderPortfolio[senderIndex] = { 
          ...senderPortfolio[senderIndex], 
          amount: newAmount 
        };
      }
    }
    
    // Add to sender's activity
    const senderActivity = {
      _id: Date.now(),
      type: "transfer_sent",
      coinId: coinId,
      amount: amount,
      value: transferValue,
      to: receiverUser.email,
      toAddress: displayAddress,
      transferMethod: transferMethod,
      date: new Date().toISOString()
    };
    
    // Update receiver's portfolio
    let receiverPortfolio = JSON.parse(localStorage.getItem(`crypto_portfolio_${receiverUser.email}`) || "[]");
    const receiverIndex = receiverPortfolio.findIndex(p => p.coinId === coinId);
    
    if (receiverIndex !== -1) {
      receiverPortfolio[receiverIndex].amount += amount;
    } else {
      receiverPortfolio.push({
        _id: Date.now(),
        coinId: coinId,
        amount: amount,
        avgPrice: currentPrice
      });
    }
    
    // Add to receiver's activity
    const receiverActivity = {
      _id: Date.now(),
      type: "transfer_received",
      coinId: coinId,
      amount: amount,
      value: transferValue,
      from: user?.email,
      fromAddress: user?.wallet?.[coinId] || "Unknown",
      date: new Date().toISOString()
    };
    
    // Save all updates
    setPortfolio(senderPortfolio);
    setActivity(prev => [senderActivity, ...prev]);
    
    localStorage.setItem(`crypto_portfolio_${user?.email}`, JSON.stringify(senderPortfolio));
    localStorage.setItem(`crypto_activity_${user?.email}`, JSON.stringify([senderActivity, ...activity]));
    
    localStorage.setItem(`crypto_portfolio_${receiverUser.email}`, JSON.stringify(receiverPortfolio));
    
    const receiverExistingActivity = JSON.parse(localStorage.getItem(`crypto_activity_${receiverUser.email}`) || "[]");
    localStorage.setItem(`crypto_activity_${receiverUser.email}`, JSON.stringify([receiverActivity, ...receiverExistingActivity]));
    
    alert(`✅ Transfer Complete!\n\n📤 Sent: ${amount} ${coinId.toUpperCase()}\n📥 To: ${receiverUser.email}\n🔗 Wallet: ${displayAddress.substring(0, 30)}...\n💰 Value: ${currencySymbols[currency]}${transferValue.toFixed(2)}`);
    
    setAddress("");
    setTransferAmount("");
    refresh();
    
  } catch (err) {
    console.error("Transfer error:", err);
    alert("Transfer failed. Please try again.");
  }
};


  // Contact Support Component
  const ContactSupport = () => (
    <div className="contact-support">
      <h4>📞 {t('contactSupport')}</h4>
      <div className="contact-info">
        <p>📧 {t('email')}: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p>
        <p>📱 {t('phone')}: <a href={`tel:${CONTACT_PHONE}`}>{CONTACT_PHONE}</a></p>
      </div>
    </div>
  );

  return (
    <div className={`container ${darkMode ? "dark" : "light"}`}>

      {/* LOGIN */}
      {!loggedIn && !isRegister && (
        <div className="card">
          <h1>🔐 {t('login')}</h1>

          <input placeholder={t('email')} onChange={(e)=>setEmail(e.target.value)} />
          <br /><br />

          <input type="password" placeholder={t('password')} onChange={(e)=>setPassword(e.target.value)} />
          <br /><br />

          <button onClick={login}>{t('login')}</button>
          <br /><br />

          <button onClick={()=>setIsRegister(true)}>{t('register')}</button>
          
          <br /><br />
          <ContactSupport />
        </div>
      )}

      {/* REGISTER */}
      {isRegister && (
        <div className="card">
          <h1>📝 {t('register')}</h1>

          <input placeholder={t('username')} onChange={(e)=>setUsername(e.target.value)} />
          <br /><br />

          <input placeholder={t('email')} onChange={(e)=>setEmail(e.target.value)} />
          <br /><br />

          <input type="password" placeholder={t('password')} onChange={(e)=>setPassword(e.target.value)} />
          <br /><br />

          <button onClick={register}>{t('register')}</button>
          <br /><br />

          <button onClick={()=>setIsRegister(false)}>{t('back')}</button>
          
          <br /><br />
          <ContactSupport />
        </div>
      )}

      {/* MAIN APP */}
      {loggedIn && user && (
        <div className="app">

          {/* SIDEBAR */}
          <div className="sidebar">
            <h2>⚡ CryptoApp</h2>

            <button onClick={() => setPageView("dashboard")}>🏠 {t('dashboard')}</button>
            <button onClick={() => setPageView("market")}>🏦 {t('market')}</button>
            <button onClick={() => setPageView("holdings")}>💼 {t('holdings')}</button>
            <button onClick={() => setPageView("activity")}>🔁 {t('activity')}</button>
            <button onClick={() => setPageView("settings")}>⚙️ {t('settings')}</button>

            <br /><br />
            <button className="logout" onClick={logout}>{t('logout')}</button>
            
            <br /><br />
            <ContactSupport />
          </div>

          {/* MAIN CONTENT */}
          <div className="main">

            {/* DASHBOARD VIEW */}
            {pageView === "dashboard" && (
              <div className="dashboard-container">
                <div className="dashboard-bg-logo">
                  <div className="bg-logo-icon">₿</div>
                  <div className="bg-logo-icon" style={{ animationDelay: '0.2s' }}>Ξ</div>
                  <div className="bg-logo-icon" style={{ animationDelay: '0.4s' }}>◎</div>
                  <div className="bg-logo-icon" style={{ animationDelay: '0.6s' }}>Ł</div>
                  <div className="bg-logo-icon" style={{ animationDelay: '0.8s' }}>₳</div>
                </div>

                <div className="hero-section">
                  <div className="welcome-badge">
                    <span className="wave-emoji">👋</span>
                    <span>{t('welcome')},</span>
                  </div>
                  <h1 className="glow-text">{user?.username}</h1>
                  <div className="balance-card-large">
  <span className="balance-label">{t('totalBalance')}</span>
  <div className="balance-amount">
  <span className="currency-symbol">{currencySymbols[currency]}</span>
  <span className="balance-number">
    {privacyMode ? "••••••" : ((user?.balance || 0) * (currencyRates[currency] || 1)).toLocaleString(undefined, { 
      minimumFractionDigits: 2, 
      maximumFractionDigits: 2 
    })}
  </span>
</div>
  
  <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginTop: '12px' }}>
    <button 
      onClick={() => {
        refresh();
        alert("✅ Balance updated!");
      }}
      style={{ 
        background: '#3b82f6', 
        padding: '6px 16px',
        fontSize: '12px',
        borderRadius: '20px',
        cursor: 'pointer'
      }}
    >
      🔄 Refresh Balance
    </button>
    
    <button 
      onClick={() => {
        console.log("=== DEBUG INFO ===");
        console.log("User:", user);
        console.log("Portfolio state:", portfolio);
        console.log("Activity state:", activity);
        console.log("Static Balance:", staticBalance);
        console.log("Converted Balance:", convertedBalance);
        
        const savedPortfolio = localStorage.getItem(`crypto_portfolio_${user?.email}`);
        console.log("Saved Portfolio:", savedPortfolio ? JSON.parse(savedPortfolio) : "None");
        
        alert(`📊 Portfolio: ${portfolio.length} items\n💰 Balance: ${staticBalance}\n\nHoldings: ${portfolio.map(p => p.coinId + ': ' + p.amount).join(', ') || 'None'}`);
      }}
      style={{ 
        background: '#6c757d', 
        padding: '6px 16px',
        fontSize: '12px',
        borderRadius: '20px',
        cursor: 'pointer'
      }}
    >
      🐛 Debug
    </button>
  </div>
  
  <div className="balance-stats" style={{ marginTop: '10px' }}>
    <span>💰 Balance updates only when you click refresh</span>
  </div>
</div>        
   </div>

                <div className="actions-grid">
                  <div className="action-card">
                    <div className="action-icon">💰</div>
                    <h3>{t('addFunds')}</h3>
                    <div className="action-input-group">
                      <input
                        type="number"
                        placeholder={t('enterAmount')}
                        onChange={(e) => setFundAmount(e.target.value)}
                      />
                      <button onClick={addFunds}>{t('add')}</button>
                    </div>
                  </div>

                  <div className="action-card">
                    <div className="action-icon">💸</div>
                    <h3>{t('withdraw')}</h3>
                    <div className="action-input-group">
                      <input
                        type="number"
                        placeholder={t('enterAmount')}
                        onChange={(e) => setWithdrawAmount(e.target.value)}
                      />
                      <button className="sell-btn" onClick={withdrawFunds}>{t('withdraw')}</button>
                    </div>
                  </div>

                  <div className="action-card">
                    <div className="action-icon">🔁</div>
                    <h3>{t('transfer')}</h3>
                    <div className="action-input-group">
                      <select onChange={(e)=>setSelectedCoin(e.target.value)}>
                        {user?.wallet && Object.keys(user.wallet).map((c)=>(
                          <option key={c} value={c}>{c.toUpperCase()}</option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder={t('enterAddress')}
                        onChange={(e)=>setAddress(e.target.value)}
                      />
                      <input
                        type="number"
                        placeholder={t('enterAmount')}
                        onChange={(e)=>setTransferAmount(e.target.value)}
                      />
                      <button className="transfer-btn" onClick={transferCoin}>{t('send')}</button>
                    </div>
                  </div>
                </div>

                <div className="wallet-section">
                  <div className="section-header">
                    <h2>👛 {t('cryptoWallets')}</h2>
                    <span className="wallet-hint">🔒 {t('clickToReveal')}</span>
                  </div>
                  <div className="wallets-grid">
  {user?.wallet && Object.entries(user.wallet).map(([coin, address]) => (
    <div key={coin} className="wallet-card">
      <div className="wallet-icon">
        {coin === 'bitcoin' && '₿'}
        {coin === 'ethereum' && 'Ξ'}
        {coin === 'solana' && '◎'}
        {coin === 'litecoin' && 'Ł'}
        {coin === 'ripple' && 'X'}
        {coin === 'cardano' && '₳'}
        {!['bitcoin', 'ethereum', 'solana', 'litecoin', 'ripple', 'cardano'].includes(coin) && '🪙'}
      </div>
      <div className="wallet-info">
        <h4>{coin.toUpperCase()}</h4>
        <div className="address-container">
          <code className="wallet-address">
            {visibleWallet === coin ? address : maskAddress(address)}
          </code>
          <button 
            className="reveal-btn"
            onClick={() => toggleWalletVisibility(coin)}
            title={visibleWallet === coin ? "Hide address" : "Show address"}
          >
            {visibleWallet === coin ? "👁️‍🗨️" : "👁️"}
          </button>
          <button 
            onClick={() => {
              navigator.clipboard.writeText(address);
              alert(`✅ ${coin.toUpperCase()} wallet address copied!\n\n${address}\n\nPaste this in the transfer field.`);
            }}
            style={{ 
              background: '#4caf50', 
              padding: '4px 8px', 
              fontSize: '11px',
              borderRadius: '6px',
              cursor: 'pointer',
              color: 'white'
            }}
            title="Copy wallet address"
          >
            📋 Copy
          </button>
        </div>
      </div>
    </div>
  ))}
</div>  </div>
              </div>
            )}

            {/* MARKET VIEW */}
            {pageView === "market" && (
              <div className="card">
                <h2>📊 {t('market')} ({currency.toUpperCase()})</h2>

                <div className="price-update-bar">
                  <span className="update-status">
                    {isRefreshing ? (
                      <span className="refreshing">🔄 {t('updatingPrices')}</span>
                    ) : (
                      <span className="updated">✅ {t('livePrices')}</span>
                    )}
                  </span>
                  {lastPriceUpdate && (
                    <span className="last-update">
                      {t('lastUpdate')}: {lastPriceUpdate.toLocaleTimeString()}
                    </span>
                  )}
                  <button 
                    onClick={manualRefreshPrices} 
                    disabled={isRefreshing}
                    className="refresh-btn"
                  >
                    {isRefreshing ? "⏳" : "🔄"} {t('refresh')}
                  </button>
                  <button 
                    onClick={forceRefreshPrices} 
                    disabled={isRefreshing}
                    className="force-refresh-btn"
                    style={{ background: '#ef4444' }}
                  >
                    ⚡ Force
                  </button>
                  <select 
                    value={priceUpdateInterval} 
                    onChange={(e) => {
                      const newInterval = Number(e.target.value);
                      setPriceUpdateInterval(newInterval);
                      localStorage.setItem("priceUpdateInterval", newInterval);
                    }}
                    className="update-interval-select"
                  >
                    <option value="3000">3 sec (Fast)</option>
                    <option value="5000">5 sec</option>
                    <option value="10000">10 sec</option>
                    <option value="30000">30 sec</option>
                    <option value="60000">1 min</option>
                    <option value="120000">2 min</option>
                    <option value="300000">5 min</option>
                    <option value="0">Manual only</option>
                  </select>
                </div>

                <table className="table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>{t('coin') || 'Coin'}</th>
                      <th>{t('priceLabel')}</th>
                      <th>1h</th>
                      <th>24h</th>
                      <th>7d</th>
                      <th>{t('volumeLabel')}</th>
                      <th>{t('marketCapLabel')}</th>
                      <th>{t('buy')}</th>
                      <th>{t('chart')}</th>
                      <th>{t('liveChart')}</th>
                    </tr>
                  </thead>

                  <tbody>
                    {coins.map((coin, index) => (
                      <tr key={coin.id}>
                        <td>{index + 1 + (page - 1) * limit}</td>
                        <td><b>{coin.name}</b> (<span className="coin-symbol">{coin.symbol?.toUpperCase()}</span>)</td>
                        <td>{formatPrice(coin.current_price)}</td>

                        <td className={coin.price_change_percentage_1h_in_currency > 0 ? "green" : "red"}>
                          {coin.price_change_percentage_1h_in_currency?.toFixed(2)}%
                        </td>

                        <td className={coin.price_change_percentage_24h > 0 ? "green" : "red"}>
                          {coin.price_change_percentage_24h?.toFixed(2)}%
                        </td>

                        <td className={coin.price_change_percentage_7d_in_currency > 0 ? "green" : "red"}>
                          {coin.price_change_percentage_7d_in_currency?.toFixed(2)}%
                        </td>

                        <td>{formatPrice(coin.total_volume)}</td>
                        <td>{formatPrice(coin.market_cap)}</td>

                        <td>
                          <input
                            type="number"
                            placeholder={t('enterAmount')}
                            onChange={(e) => handleAmountChange(coin.id, e.target.value)}
                          />
                          <button onClick={() => buyCoin(coin)}>{t('buy')}</button>
                        </td>
                        <td>
                          <button 
                            className="chart-btn"
                            onClick={() => {
                              setSelectedChartCoin(coin);
                              fetchChartData(coin.id, chartDays);
                              setShowChartModal(true);
                            }}
                          >
                            📊
                          </button>
                        </td>
                        <td>
                          <button 
                            className="live-chart-btn"
                            onClick={async () => {
                              setSelectedChartCoin(coin);
                              setShowRealtimeChartModal(true);
                              setIsChartLoading(true);
                              await fetchHistoricalData(coin.id, selectedInterval);
                              initWebSocket(coin.id, selectedInterval);
                            }}
                          >
                            📈 Live
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="pagination-container">
                  <button onClick={() => setPage(page - 1)} disabled={page === 1}>
                    ⬅ {t('prev') || 'Prev'}
                  </button>
                  <span style={{ margin: "10px" }}>{t('page') || 'Page'} {page}</span>
                  <button onClick={() => setPage(page + 1)} disabled={page >= 10}>
                    {t('next') || 'Next'} ➡
                  </button>
                  <br /><br />
                  <select onChange={(e) => setLimit(Number(e.target.value))}>
                    <option value="20">20</option>
                    <option value="50">50</option>
                    <option value="100">100</option>
                  </select>
                </div>
              </div>
            )}

            {/* HOLDINGS VIEW */}
            {/* HOLDINGS VIEW */}
{/* HOLDINGS VIEW */}
{pageView === "holdings" && (
  <div className="card">
    <h2>💼 {t('holdings')}</h2>
    <button 
      onClick={() => refresh()}
      style={{ marginBottom: '15px', padding: '5px 12px', fontSize: '12px' }}
    >
      🔄 Refresh Holdings
    </button>
    {!portfolio || portfolio.filter(item => item.amount > 0).length === 0 ? (
      <p>{t('holdingsEmpty')}</p>
    ) : (
      portfolio.filter(item => item.amount > 0).map((item, index) => {
        const coinData = coins.find(c => c.id === item.coinId);
        const currentPrice = coinData?.current_price || 0;
        const totalValue = item.amount * currentPrice;
        return (
          <div key={item._id || index} className="portfolio-item">
            <p><strong>{item.coinId?.toUpperCase() || item.coinId}</strong></p>
            <p>📊 Amount: {item.amount} {item.coinId?.toUpperCase()}</p>
            <p>💰 Current Value: {formatPrice(totalValue)}</p>
            <p>📈 Avg Purchase Price: {formatPrice(item.avgPrice)}</p>
            <input
              type="number"
              placeholder={t('sellAmount')}
              onChange={(e) => handleSellAmount(item.coinId, e.target.value)}
              value={sellAmounts[item.coinId] || ""}
              style={{ width: '150px', marginRight: '10px' }}
            />
            <button className="sell" onClick={() => sellCoin(item)}>{t('sell')}</button>
          </div>
        );
      })
    )}
  </div>
)}

            {/* ACTIVITY VIEW */}
            {pageView === "activity" && (
              <div className="card">
                <h2>📜 {t('activity')}</h2>
                {activity.length === 0 ? (
                  <p>{t('activityEmpty')}</p>
                ) : (
                  activity.map(item => (
                    <div key={item._id} className="activity-item">
                      <p><strong>{item.type.toUpperCase()}</strong> - {item.coinId}</p>
                      <p>{t('amount')}: {item.amount}</p>
                      {item.price && <p>{t('priceLabel')}: {formatPrice(item.price)}</p>}
                      {item.to && <p>To: {item.to}</p>}
                      {item.from && <p>From: {item.from}</p>}
                      <p>{new Date(item.date).toLocaleString()}</p>
                      <hr />
                    </div>
                  ))
                )}
              </div>
            )}

            {/* SETTINGS VIEW */}
            {pageView === "settings" && (
              <div className="settings-container">
                <h2>⚙️ {t('settings')}</h2>
                
                <div className="settings-section">
                  <h3>🎨 {t('theme')}</h3>
                  <div className="setting-item">
                    <label>{t('theme')}</label>
                    <button onClick={toggleTheme}>
                      {darkMode ? "☀️ " + t('lightMode') : "🌙 " + t('darkMode')}
                    </button>
                  </div>
                  <div className="setting-item">
                    <label>{t('privacyMode')}</label>
                    <button onClick={togglePrivacyMode}>
                      {privacyMode ? "🙈 " + t('privacyModeOff') : "👁️ " + t('privacyModeOn')}
                    </button>
                    <small>{t('hideBalance') || 'Hides your balance from view'}</small>
                  </div>
                </div>

                <div className="settings-section">
                  <h3>💱 {t('currencySettings')}</h3>
                  <div className="setting-item">
                    <label>{t('displayCurrency')}</label>
                    <select value={currency} onChange={(e) => changeCurrency(e.target.value)}>
                      <option value="usd">USD ($)</option>
                      <option value="eur">EUR (€)</option>
                      <option value="gbp">GBP (£)</option>
                      <option value="inr">INR (₹)</option>
                    </select>
                  </div>
                </div>

                <div className="settings-section">
                  <h3>🌐 {t('languageSettings')}</h3>
                  <div className="setting-item">
                    <label>{t('selectLanguage')}</label>
                    <select value={language} onChange={(e) => changeLanguage(e.target.value)}>
                      <option value="en">English</option>
                      <option value="es">Español</option>
                      <option value="fr">Français</option>
                      <option value="de">Deutsch</option>
                      <option value="zh">中文</option>
                    </select>
                  </div>
                </div>

                <div className="settings-section">
                  <h3>💰 {t('priceUpdate')}</h3>
                  <div className="setting-item">
                    <label>{t('autoPriceRefresh')}</label>
                    <select 
                      value={priceUpdateInterval} 
                      onChange={(e) => {
                        const newInterval = Number(e.target.value);
                        setPriceUpdateInterval(newInterval);
                        localStorage.setItem("priceUpdateInterval", newInterval);
                      }}
                    >
                      <option value="3000">3 sec (Fast)</option>
                      <option value="5000">5 sec</option>
                      <option value="10000">10 sec</option>
                      <option value="30000">30 sec</option>
                      <option value="60000">1 min</option>
                      <option value="120000">2 min</option>
                      <option value="300000">5 min</option>
                      <option value="0">Manual only</option>
                    </select>
                  </div>
                </div>

                <div className="settings-section">
                  <h3>🔔 {t('notificationSettings')}</h3>
                  <div className="setting-item">
                    <label>{t('enableNotifications')}</label>
                    <button onClick={() => setNotifications(!notifications)}>
                      {notifications ? "🔕 " + (t('disable') || 'Disable') : "🔔 " + (t('enable') || 'Enable')}
                    </button>
                  </div>
                  <div className="setting-item">
                    <label>{t('soundAlertsLabel')}</label>
                    <button onClick={() => setSoundAlerts(!soundAlerts)}>
                      {soundAlerts ? "🔊 " + (t('mute') || 'Mute') : "🔇 " + (t('enable') || 'Enable')}
                    </button>
                  </div>
                  <div className="setting-item">
                    <label>{t('autoRefreshLabel')} ({t('seconds')})</label>
                    <select value={autoRefresh} onChange={(e) => {
                      setAutoRefresh(Number(e.target.value));
                      localStorage.setItem("autoRefresh", e.target.value);
                    }}>
                      <option value="0">{t('off')}</option>
                      <option value="10">10 {t('seconds')}</option>
                      <option value="30">30 {t('seconds')}</option>
                      <option value="60">1 {t('minute')}</option>
                      <option value="300">5 {t('minutes')}</option>
                    </select>
                  </div>
                </div>

                <div className="settings-section">
                  <h3>🚨 {t('priceAlertsLabel')}</h3>
                  <div className="setting-item">
                    <button onClick={() => setShowAlertModal(true)}>➕ {t('addNewAlert')}</button>
                  </div>
                  {priceAlerts.length > 0 && (
                    <div className="alerts-list">
                      <h4>{t('activeAlerts')}:</h4>
                      {priceAlerts.map(alert => (
                        <div key={alert.id} className="alert-item">
                          <span>{alert.coinId} → {formatPrice(alert.targetPrice)}</span>
                          {alert.triggered && <span className="triggered-badge">✓ {t('triggered') || 'Triggered'}</span>}
                          <button className="small-btn" onClick={() => removePriceAlert(alert.id)}>🗑️</button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="settings-section">
                  <h3>🔒 {t('securitySettings')}</h3>
                  <div className="setting-item">
                    <label>{t('twoFactorAuth')}</label>
                    <button onClick={twoFactorEnabled ? disableTwoFactor : toggleTwoFactor}>
                      {twoFactorEnabled ? "✅ " + t('disable2FA') : "🔐 " + t('enable2FA')}
                    </button>
                  </div>
                  <div className="setting-item">
                    <label>{t('sessionTimeoutLabel')}</label>
                    <select value={sessionTimeout} onChange={(e) => {
                      setSessionTimeout(Number(e.target.value));
                      localStorage.setItem("sessionTimeout", e.target.value);
                    }}>
                      <option value="5">5 {t('minutes')}</option>
                      <option value="15">15 {t('minutes')}</option>
                      <option value="30">30 {t('minutes')}</option>
                      <option value="60">1 {t('hour')}</option>
                      <option value="0">{t('never')}</option>
                    </select>
                  </div>
                </div>

                <div className="settings-section">
                  <h3>📊 {t('chartSettings')}</h3>
                  <div className="setting-item">
                    <label>{t('defaultTimeframe')}</label>
                    <select value={chartTimeframe} onChange={(e) => {
                      setChartTimeframe(e.target.value);
                      localStorage.setItem("chartTimeframe", e.target.value);
                    }}>
                      <option value="1h">1 {t('hour')}</option>
                      <option value="24h">24 {t('hours') || 'Hours'}</option>
                      <option value="7d">7 {t('days') || 'Days'}</option>
                      <option value="30d">30 {t('days') || 'Days'}</option>
                    </select>
                  </div>
                </div>

                <div className="settings-section">
                  <h3>📄 {t('dataExport')}</h3>
                  <div className="setting-item">
                    <label>{t('exportFormat')}</label>
                    <select value={exportFormat} onChange={(e) => setExportFormat(e.target.value)}>
                      <option value="csv">CSV</option>
                      <option value="pdf">PDF ({t('print') || 'Print'})</option>
                    </select>
                  </div>
                  <div className="setting-item">
                    <button onClick={exportData}>📥 {t('exportData')}</button>
                  </div>
                </div>

                <div className="settings-section">
                  <h3>👤 {t('accountInfo')}</h3>
                  <div className="setting-item">
                    <p><strong>{t('username')}:</strong> {user?.username}</p>
                    <p><strong>{t('email')}:</strong> {user?.email}</p>
                    <p><strong>{t('memberSince')}:</strong> {formatMemberSince(user?.createdAt)}</p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {/* PAYMENT MODAL */}
      {showPaymentModal && (
        <div className="modal-overlay" onClick={() => setShowPaymentModal(false)}>
          <div className="modal-content payment-modal" onClick={(e) => e.stopPropagation()}>
            <div className="chart-modal-header">
              <h3>{paymentType === "add" ? "💰 " + t('addFunds') : "💸 " + t('withdraw')}</h3>
              <button className="close-modal-btn" onClick={() => setShowPaymentModal(false)}>✕</button>
            </div>
            
            <div className="payment-amount">
  <h2>{currencySymbols[currency]}{paymentType === "add" ? fundAmount : withdrawAmount}</h2>
  <small style={{ fontSize: '12px', opacity: 0.8 }}>{currency.toUpperCase()}</small>
</div>

            {paymentType === "add" ? (
              <>
                <div className="payment-methods">
                  <label>{t('selectPaymentMethod')}</label>
                  <div className="payment-options">
                    {paymentMethods.map(method => (
                      <button
                        key={method.id}
                        className={`payment-option ${selectedPaymentMethod === method.id ? 'active' : ''}`}
                        onClick={() => setSelectedPaymentMethod(method.id)}
                      >
                        <span className="payment-icon">{method.icon}</span>
                        <span>{method.name}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="upi-details">
  <label>💳 UPI ID for Payment</label>
  <div className="upi-id-box" style={{ 
    background: 'linear-gradient(135deg, #4caf50, #45a049)',
    padding: '12px',
    borderRadius: '12px'
  }}>
    <code style={{ 
      fontSize: '18px', 
      fontWeight: 'bold',
      color: 'white',
      wordBreak: 'break-all',
      textAlign: 'center'
    }}>
      9398223272@superyes
    </code>
    <button 
      onClick={() => {
        navigator.clipboard.writeText("9398223272@superyes");
        alert("✅ UPI ID copied! Make payment to 9398223272@superyes");
      }}
      style={{ background: 'white', color: '#4caf50' }}
    >
      📋 Copy
    </button>
  </div>
  <small style={{ display: 'block', marginTop: '8px', color: '#4caf50' }}>
    ✅ Works with PhonePe, Google Pay, Paytm, and all UPI apps
  </small>
  <small style={{ display: 'block', marginTop: '4px', fontSize: '11px' }}>
    🔑 Transaction Ref: {sessionStorage.getItem("currentTransactionId") || "Generating..."}
  </small>
</div>

                <div className="qr-section">
  <label>📱 Scan QR Code to Pay</label>
  <div className="qr-code" style={{ textAlign: 'center' }}>
    <QRCodeCanvas 
      value={`pay?pa=9398223272@superyes&pn=CryptoApp&am=${paymentType === "add" ? fundAmount : withdrawAmount}&cu=INR&tn=Wallet%20Add%20Funds`}
      size={180}
      bgColor="#ffffff"
      fgColor="#000000"
      level="H"
      includeMargin={true}
    />
  </div>
  <p className="qr-instruction" style={{ fontSize: '13px', marginTop: '10px', fontWeight: 'bold' }}>
    ✅ Scan with <strong>PhonePe • Google Pay • Paytm • Any UPI App</strong>
  </p>
  <small style={{ display: 'block', marginTop: '8px', fontSize: '11px', color: '#666' }}>
    Or pay manually to: <strong>9398223272@superyes</strong>
  </small>
</div>

                <div className="transaction-id">
                  <label>{t('transactionId')}</label>
                  <input
                    type="text"
                    placeholder={t('enterTransactionId')}
                    value={paymentReference}
                    onChange={(e) => setPaymentReference(e.target.value)}
                  />
                </div>
              </>
            ) : (
              <>
                <div className="withdraw-upi">
  <label>{t('enterUPI')}</label>
  <input
    type="text"
    placeholder="yourname@bankname"
    value={paymentUPI}
    onChange={(e) => setPaymentUPI(e.target.value)}
  />
  <small>Amount to receive: {currencySymbols[currency]}{withdrawAmount} {currency.toUpperCase()}</small>
</div>

                <div className="payment-methods">
                  <label>{t('selectPaymentMethod')}</label>
                  <div className="payment-options">
                    {paymentMethods.map(method => (
                      <button
                        key={method.id}
                        className={`payment-option ${selectedPaymentMethod === method.id ? 'active' : ''}`}
                        onClick={() => setSelectedPaymentMethod(method.id)}
                      >
                        <span className="payment-icon">{method.icon}</span>
                        <span>{method.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="modal-buttons">
              <button onClick={verifyPayment} disabled={paymentStatus === "processing"}>
                {paymentStatus === "processing" ? "⏳ Processing..." : (paymentType === "add" ? t('confirmPayment') : t('requestWithdraw'))}
              </button>
              <button onClick={() => setShowPaymentModal(false)}>{t('cancel')}</button>
            </div>
          </div>
        </div>
      )}


      {/* 2FA Modal */}
      {show2FAModal && (
        <div className="modal-overlay" onClick={() => setShow2FAModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>🔐 {t('twoFactorAuth')}</h3>
            <p>{t('enter2FACode')}</p>
            <input
              type="text"
              placeholder="6-digit code"
              value={twoFactorCode}
              onChange={(e) => setTwoFactorCode(e.target.value)}
              maxLength="6"
            />
            <div className="modal-buttons">
              <button onClick={verifyTwoFactor}>{t('verify')}</button>
              <button onClick={() => setShow2FAModal(false)}>{t('cancel')}</button>
            </div>
            <small>{t('demoCode')} "123456"</small>
          </div>
        </div>
      )}

      {/* Price Alert Modal */}
      {showAlertModal && (
        <div className="modal-overlay" onClick={() => setShowAlertModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h3>🚨 {t('addNewAlert')}</h3>
            <select value={alertCoin} onChange={(e) => setAlertCoin(e.target.value)}>
              <option value="">{t('selectCoinPlaceholder')}</option>
              {coins.slice(0, 20).map(coin => (
                <option key={coin.id} value={coin.id}>{coin.name}</option>
              ))}
            </select>
            <input
              type="number"
              placeholder={t('targetPrice')}
              value={alertPrice}
              onChange={(e) => setAlertPrice(e.target.value)}
            />
            <div className="modal-buttons">
              <button onClick={addPriceAlert}>{t('setAlert')}</button>
              <button onClick={() => setShowAlertModal(false)}>{t('cancel')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Simple Chart Modal */}
      {showChartModal && selectedChartCoin && (
        <div className="modal-overlay" onClick={() => setShowChartModal(false)}>
          <div className="modal-content chart-modal" onClick={(e) => e.stopPropagation()}>
            <h3>📊 {selectedChartCoin.name} - Price Chart ({currency.toUpperCase()})</h3>
            <div className="chart-timeframe">
              <button onClick={() => { setChartDays(1); fetchChartData(selectedChartCoin.id, 1); }}>1D</button>
              <button onClick={() => { setChartDays(7); fetchChartData(selectedChartCoin.id, 7); }}>1W</button>
              <button onClick={() => { setChartDays(30); fetchChartData(selectedChartCoin.id, 30); }}>1M</button>
              <button onClick={() => { setChartDays(90); fetchChartData(selectedChartCoin.id, 90); }}>3M</button>
            </div>
            {chartData.length > 0 ? (
              <LineChart width={600} height={400} data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" />
                <YAxis domain={['auto', 'auto']} />
                <Tooltip formatter={(value) => `${currencySymbols[currency]}${value.toLocaleString()}`} />
                <Line type="monotone" dataKey="price" stroke="#8884d8" strokeWidth={2} dot={false} />
              </LineChart>
            ) : (
              <div className="chart-loading">Loading chart data...</div>
            )}
            <div className="modal-buttons">
              <button onClick={() => setShowChartModal(false)}>{t('close')}</button>
            </div>
          </div>
        </div>
      )}

      {/* Real-Time Candlestick Chart Modal */}
      {/* Real-Time Candlestick Chart Modal */}
{showRealtimeChartModal && selectedChartCoin && (
  <div className="modal-overlay" onClick={() => {
    if (wsConnection) wsConnection.close();
    setShowRealtimeChartModal(false);
    setSelectedChartCoin(null);
  }}>
    <div className="modal-content chart-modal-large" onClick={(e) => e.stopPropagation()}>
      <div className="chart-modal-header">
        <h3>📊 {selectedChartCoin.name} - {t('candlestickChart')}</h3>
        <button className="close-modal-btn" onClick={() => {
          if (wsConnection) wsConnection.close();
          setShowRealtimeChartModal(false);
          setSelectedChartCoin(null);
        }}>✕</button>
      </div>
      
      <div className="chart-controls">
        <div className="interval-buttons">
          {['1m','5m','15m','1h','4h','1d'].map(interval => (
            <button key={interval}
              className={selectedInterval === interval ? 'active' : ''}
              onClick={() => handleIntervalChange(interval)}>
              {interval}
            </button>
          ))}
        </div>
        <div className="chart-status">
          <span className="live-badge">● LIVE</span>
          <span>Chart ready: {chartLibLoaded ? '✅' : '⏳'}</span>
        </div>
      </div>
      
      {isChartLoading && (
        <div className="chart-loading-state">
          <div className="spinner"></div>
          <p>Loading chart data...</p>
          <p>Fetching {selectedChartCoin?.name} data...</p>
        </div>
      )}
      
      {!isChartLoading && ohlcData.length === 0 && (
        <div className="chart-loading-state">
          <p>⚠️ No data available for {selectedChartCoin?.name}</p>
          <p>Check console for errors. Try a different coin or interval.</p>
        </div>
      )}
      
      {/* Force a visible container with inline styles */}
      <div 
        ref={chartContainerRef} 
        className="realtime-chart-container"
        style={{ 
          height: '500px', 
          width: '100%', 
          background: darkMode ? '#1e222d' : '#ffffff',
          border: '1px solid #2a2e39',
          position: 'relative'
        }}
      />
      
      <div className="chart-info">
        <p>💡 {t('howToRead')}</p>
        <p style={{fontSize: '11px', marginTop: '8px'}}>
          Data points: {ohlcData.length} | Library loaded: {chartLibLoaded ? 'Yes' : 'No'}
        </p>
      </div>
    </div>
  </div>
)}
    </div>
  );
}
export default App;