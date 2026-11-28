import { useEffect, useMemo, useState } from 'react'
import './App.css'

const apiBaseUrl = (import.meta.env.VITE_API_URL || 'http://localhost:3000').replace(/\/$/, '')

// Demo administrator: only this account can open the Admin Demo View.
const DEMO_ADMIN_EMAIL = 'amaravathi0707@gmail.com'

const initialPharmacies = [
  {
    id: 'sri-lakshmi-medicals',
    name: 'Sri Lakshmi Medicals',
    area: 'MG Road, Chintamani',
    distance: '0.8 km',
    phone: '+91 98765 43210',
    updated: '8 min ago',
    showRates: false,
    medicines: [
      { name: 'Paracetamol 500 mg', price: 18, mrp: 20, stock: 24, threshold: 10 },
      { name: 'Cetirizine 10 mg', price: 22, mrp: 25, stock: 12, threshold: 10 },
      { name: 'ORS sachet', price: 21, mrp: 22, stock: 8, threshold: 10 },
    ],
  },
  {
    id: 'healthplus-pharmacy',
    name: 'HealthPlus Pharmacy',
    area: 'Bengaluru Road, Chintamani',
    distance: '1.4 km',
    phone: '+91 98765 12340',
    updated: '22 min ago',
    showRates: false,
    medicines: [
      { name: 'Paracetamol 500 mg', price: 20, mrp: 22, stock: 10 },
      { name: 'Vitamin C 500 mg', price: 65, mrp: 70, stock: 16 },
      { name: 'ORS sachet', price: 20, mrp: 22, stock: 14 },
    ],
  },
  {
    id: 'city-care-medicals',
    name: 'City Care Medicals',
    area: 'RTC Bus Stand Road, Chintamani',
    distance: '2.1 km',
    phone: '+91 99887 66554',
    updated: '1 hr ago',
    showRates: false,
    medicines: [
      { name: 'Cetirizine 10 mg', price: 24, mrp: 28, stock: 6 },
      { name: 'Vitamin C 500 mg', price: 60, mrp: 65, stock: 9 },
    ],
  },
]

const dateAfterDays = (days) => {
  const date = new Date()
  date.setDate(date.getDate() + days)

  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    '0'
  )}-${String(date.getDate()).padStart(2, '0')}`
}

const daysUntil = (dateValue) =>
  Math.ceil(
    (new Date(`${dateValue}T00:00:00`).getTime() -
      new Date().setHours(0, 0, 0, 0)) /
      86400000
  )

const sellableStock = (medicine, batches, pharmacyId) => {
  const medicineBatches = batches.filter(
    (batch) =>
      batch.medicine === medicine.name &&
      batch.pharmacyId === pharmacyId
  )

  if (!medicineBatches.length) return medicine.stock

  return medicineBatches
    .filter(
      (batch) =>
        batch.batch.trim() &&
        batch.expiry &&
        daysUntil(batch.expiry) >= 0
    )
    .reduce((total, batch) => total + batch.quantity, 0)
}

const readSaved = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}

const makePharmacyId = (name) =>
  name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || `pharmacy-${Date.now()}`

const normalizePharmacies = (pharmacies) =>
  pharmacies.map((pharmacy) => ({
    ...pharmacy,
    id: pharmacy.id || makePharmacyId(pharmacy.name),
  }))

const initialExpiryBatches = [
  {
    id: 1,
    pharmacyId: 'sri-lakshmi-medicals',
    medicine: 'Paracetamol 500 mg',
    batch: 'PCM-24A',
    mfg: dateAfterDays(-120),
    expiry: dateAfterDays(65),
    mrp: 20,
    sellingPrice: 18,
    quantity: 12,
    reminderDays: 90,
  },
  {
    id: 2,
    pharmacyId: 'sri-lakshmi-medicals',
    medicine: 'Paracetamol 500 mg',
    batch: 'PCM-24B',
    mfg: dateAfterDays(-80),
    expiry: dateAfterDays(205),
    mrp: 20,
    sellingPrice: 18,
    quantity: 12,
    reminderDays: 180,
  },
  {
    id: 3,
    pharmacyId: 'sri-lakshmi-medicals',
    medicine: 'Cetirizine 10 mg',
    batch: 'CTZ-18C',
    mfg: dateAfterDays(-100),
    expiry: dateAfterDays(145),
    mrp: 25,
    sellingPrice: 22,
    quantity: 12,
    reminderDays: 180,
  },
  {
    id: 4,
    pharmacyId: 'sri-lakshmi-medicals',
    medicine: 'ORS sachet',
    batch: 'ORS-33D',
    mfg: dateAfterDays(-60),
    expiry: dateAfterDays(35),
    mrp: 22,
    sellingPrice: 21,
    quantity: 8,
    reminderDays: 90,
  },
]

const normalizeExpiryBatches = (batches, pharmacies) =>
  (Array.isArray(batches) ? batches : []).map((batch, index) => {
    const medicine = String(
      batch.medicine ?? batch.medicineName ?? ''
    ).trim()
    const matchingPharmacy =
      pharmacies.find((pharmacy) => pharmacy.id === batch.pharmacyId) ||
      pharmacies.find((pharmacy) =>
        pharmacy.medicines.some((item) => item.name === medicine)
      ) ||
      pharmacies[0]
    const matchingMedicine = matchingPharmacy?.medicines.find(
      (item) => item.name === medicine
    )

    return {
      ...batch,
      id: batch.id ?? batch._id ?? `${matchingPharmacy?.id || 'batch'}-${index}`,
      pharmacyId: matchingPharmacy?.id || '',
      medicine,
      batch: String(batch.batch ?? batch.batchNumber ?? ''),
      mfg: String(batch.mfg || batch.mfgDate || batch.manufacturingDate || ''),
      expiry: String(batch.expiry || batch.expiryDate || ''),
      mrp: Number(
        batch.mrp ?? batch.price ?? matchingMedicine?.mrp ?? matchingMedicine?.price ?? 0
      ),
      sellingPrice: Number(
        batch.sellingPrice ?? batch.price ?? matchingMedicine?.price ?? 0
      ),
      quantity: Math.max(0, Number(batch.quantity) || 0),
      reminderDays: Math.max(0, Number(batch.reminderDays ?? 90) || 0),
    }
  })

const translations = {
  en: {
    tagline: 'MEDICINE, MADE EASIER',
    findMedicine: 'Find medicine',
    howWorks: 'How it works',
    pharmacySignIn: 'Pharmacy sign in',
    login: 'Login',
    register: 'Register',
    patient: 'Patient',
    pharmacist: 'Pharmacist',
    fullName: 'Full name',
    email: 'Email',
    mobile: 'Mobile number',
    password: 'Password',
    confirmPassword: 'Confirm password',
    pharmacyName: 'Pharmacy name',
    address: 'Address',
    city: 'City',
    pincode: 'PIN code',
    contactNumber: 'Pharmacy contact number',
    licenseNumber: 'License / registration number',
    licenseDocument: 'License document',
    chooseFile: 'Choose document',
    noFile: 'No document selected',
    documentNote:
      'For this college demo, the selected document is sent to the backend as a file data URL.',
    createAccount: 'Create account',
    creatingAccount: 'Creating account…',
    haveAccount: 'Already have an account?',
    needAccount: 'Need an account?',
    logout: 'Logout',
    welcome: 'Welcome',
    authRequired: 'Please login to continue.',
    registerSuccess: 'Registration successful. You can now login.',
    loginSuccess: 'Login successful.',
    authFailed:
      'Authentication failed. Check your details and try again.',
    passwordMismatch: 'Passwords do not match.',
    pharmacyRegistrationSuccess:
      'Pharmacy registration submitted for admin approval.',
    pharmacyRegistrationFailed:
      'Account was created, but pharmacy registration could not be submitted. You can complete it from the dashboard.',
    pendingApproval: 'Your pharmacy is pending admin approval.',
    noAdminRegistration:
      'Admin accounts are created by the project administrator.',

    localAvailability: 'LOCAL PHARMACY AVAILABILITY',
    findTitle: 'Find your medicine.',
    findNearby: 'Find it nearby.',
    patientIntro:
      'Check pharmacy-reported availability around Chintamani, then visit a nearby pharmacy to purchase the medicine.',
    searchPlaceholder: 'Search a medicine name...',
    tryLabel: 'Try:',
    nearYou: 'AVAILABILITY NEAR YOU',
    popular: 'Popular medicines',
    resultsFor: 'Results for',
    listings: 'listings at',
    pharmacies: 'pharmacies',
    reported:
      'Pharmacy-reported availability · Latest update shown',
    openToday: 'Open today',
    updated: 'Updated',
    price: 'Price',
    available: 'Available',
    limited: 'Limited availability',
    unavailable: 'Unavailable',
    visitPharmacy: 'Visit pharmacy',
    noResults: 'No matching medicines yet',
    tryAnother:
      'Try a different name or spelling. You can also contact a nearby pharmacy directly.',
    showPopular: 'Show popular medicines',
    sampleData:
      'Demo listings. Availability and prices are sample data, not live pharmacy inventory.',
    rankingNote:
      'Rate-sharing pharmacies first · lowest listed price first · nearest breaks ties',

    simpleDirect: 'SIMPLE AND DIRECT',
    journeyTitle: 'From search to pharmacy in a few steps',
    searchStep: 'Search a medicine',
    searchStepText: 'Enter a medicine name to see local listings.',
    compareStep: 'Check availability',
    compareStepText:
      'Rates appear only when a pharmacy allows patients to see them.',
    callStep: 'Visit the pharmacy',
    callStepText:
      'Go to a nearby pharmacy to purchase the medicine.',
    noOrders:
      'No orders · No reservations · Pharmacy confirmed',
    footerQuote:
      'Better access to medicine begins with better access to information.',

    pharmacyDashboard: 'PHARMACY DASHBOARD',
    patientView: 'Patient view',
    pharmacyInventory: 'PHARMACY INVENTORY',
    manageListings: 'Manage your listings',
    manageIntro:
      'Update your own prices and reported quantities. Changes appear in the patient search demo.',
    demoAccount: 'Demo account',
    apiConnected: 'API CONNECTED',
    showRates: 'Show medicine rates to patients',
    ratePermission:
      'Choose whether this pharmacy shares its selling price and MRP on patient listings.',
    allowed: 'Allowed',
    hidden: 'Hidden',
    medicineCatalogue: 'Medicine catalogue',
    catalogueIntro:
      'Edit total stock here; each batch below keeps its own number and expiry details.',
    medicine: 'MEDICINE',
    mrp: 'MRP (₹)',
    sellingPrice: 'SELLING PRICE (₹)',
    totalStock: 'TOTAL STOCK',
    ratesAllowed: 'Rates approved for patient view',
    ratesHidden: 'Rates hidden from patients',
    addedStockNeedsDetails: 'Added stock needs batch details.',
    lowStock: 'Low-stock watch',
    reorderThreshold:
      'Set a reorder threshold for each medicine.',
    needsAttention: 'needs attention',
    currentAvailable: 'Current available',
    alertAt: 'Alert at',
    units: 'units',
    allAboveThreshold:
      'All listed medicines are above their reorder thresholds.',
    expiryWatch: 'Batch expiry watch',
    batchDescription:
      'Each row is one medicine batch. Add a new row when a delivery has a different batch number.',
    addBatch: '＋ Add batch',
    showExpiring: 'Show batches expiring within',
    allDates: 'All dates',
    reminderByBatch:
      'Reminder timing can be set per batch.',
    batchNumber: 'Batch number',
    mfgDate: 'MFG date',
    expiryDate: 'Expiry date',
    batchMrp: 'Batch MRP (₹)',
    batchSellingPrice: 'Batch selling price (₹)',
    batchQuantity: 'Batch qty',
    remindBefore: 'Remind before',
    incompleteBatch: 'Enter batch number and expiry',
    expired: 'Expired',
    daysAgo: 'days ago',
    reminderActive: 'Reminder active',
    daysLeft: 'days left',
    noBatches:
      'No batches expire within this filter. Try 180 days or All dates.',
    expiredExcluded:
      'A batch with missing details is excluded from patient availability until its batch number and expiry are entered. This demo shows reminders; it does not send notifications yet.',
    days: 'days',
    today: 'Today',
    stockMovementToday: 'Stock movement today',
    movementIntro:
      'Track medicine added to or moved out of your shop.',
    stockIn: 'Stock in',
    stockOut: 'Stock out',
    noMovements:
      'No stock movements recorded yet. Edit a batch quantity to record stock in or stock out.',
    newDelivery:
      'For a new delivery with a different expiry date, use Add batch in the expiry section.',
    saveUpdates: 'Save updates',
    saving: 'Saving…',
    savedMessage:
      '✓ Updates saved to the MediTrack backend and database.',
    offlineMessage:
      'The API is not responding. Changes are still saved in this browser; start the backend terminal and try Save updates again.',
    shareFeedback: 'Share feedback',
    feedbackPlaceholder:
      'How was your visit? (optional details)',
    sendFeedback: 'Send feedback',
    cancel: 'Cancel',
    feedbackThanks:
      'Thanks for sharing your visit feedback.',
    feedbackFailed:
      'Feedback could not be sent. Please try again.',
    recentFeedback: 'Recent patient feedback',
    feedbackEmpty: 'No patient feedback yet.',
    feedbackSending: 'Sending…',
    visitStep: 'Visit the pharmacy',
    visitStepText:
      'Go to a nearby pharmacy to purchase the medicine.',
    justNow: 'just now',
    minutesAgo: 'min ago',
    hoursAgo: 'hr ago',
    apiOffline: 'API OFFLINE',
    apiConnecting: 'CONNECTING',
    ratesConfirm:
      'Only when you allow rate sharing will patients see these rates. They should confirm the final price with your pharmacy.',
    controlsRates: 'Pharmacy controls rates',
    controlsRatesText:
      'Your pharmacy manages the listed MRP and selling price. Patients see them only when this pharmacy allows rate sharing.',
  },

  kn: {
    tagline: 'ಔಷಧಿ ಮಾಹಿತಿ ಸುಲಭವಾಗಿ',
    findMedicine: 'ಔಷಧಿ ಹುಡುಕಿ',
    howWorks: 'ಇದು ಹೇಗೆ ಕೆಲಸ ಮಾಡುತ್ತದೆ',
    pharmacySignIn: 'ಔಷಧ ಅಂಗಡಿ ಲಾಗಿನ್',
    login: 'ಲಾಗಿನ್',
    register: 'ನೋಂದಣಿ',
    patient: 'ರೋಗಿ',
    pharmacist: 'ಔಷಧಗಾರ',
    fullName: 'ಪೂರ್ಣ ಹೆಸರು',
    email: 'ಇಮೇಲ್',
    mobile: 'ಮೊಬೈಲ್ ಸಂಖ್ಯೆ',
    password: 'ಪಾಸ್‌ವರ್ಡ್',
    confirmPassword: 'ಪಾಸ್‌ವರ್ಡ್ ದೃಢೀಕರಿಸಿ',
    pharmacyName: 'ಔಷಧ ಅಂಗಡಿ ಹೆಸರು',
    address: 'ವಿಳಾಸ',
    city: 'ನಗರ',
    pincode: 'ಪಿನ್ ಕೋಡ್',
    contactNumber: 'ಔಷಧ ಅಂಗಡಿ ಸಂಪರ್ಕ ಸಂಖ್ಯೆ',
    licenseNumber: 'ಲೈಸೆನ್ಸ್ / ನೋಂದಣಿ ಸಂಖ್ಯೆ',
    licenseDocument: 'ಲೈಸೆನ್ಸ್ ದಾಖಲೆ',
    chooseFile: 'ದಾಖಲೆ ಆಯ್ಕೆಮಾಡಿ',
    noFile: 'ಯಾವುದೇ ದಾಖಲೆ ಆಯ್ಕೆ ಮಾಡಿಲ್ಲ',
    documentNote:
      'ಈ ಕಾಲೇಜು ಡೆಮೋಗಾಗಿ ಆಯ್ಕೆ ಮಾಡಿದ ದಾಖಲೆ backend ಗೆ file data URL ಆಗಿ ಕಳುಹಿಸಲಾಗುತ್ತದೆ.',
    createAccount: 'ಖಾತೆ ರಚಿಸಿ',
    creatingAccount: 'ಖಾತೆ ರಚಿಸಲಾಗುತ್ತಿದೆ…',
    haveAccount: 'ಈಗಾಗಲೇ ಖಾತೆ ಇದೆಯೇ?',
    needAccount: 'ಖಾತೆ ಬೇಕೇ?',
    logout: 'ಲಾಗ್‌ಔಟ್',
    welcome: 'ಸ್ವಾಗತ',
    authRequired: 'ಮುಂದುವರಿಯಲು ಲಾಗಿನ್ ಮಾಡಿ.',
    registerSuccess:
      'ನೋಂದಣಿ ಯಶಸ್ವಿಯಾಗಿದೆ. ಈಗ ಲಾಗಿನ್ ಮಾಡಬಹುದು.',
    loginSuccess: 'ಲಾಗಿನ್ ಯಶಸ್ವಿಯಾಗಿದೆ.',
    authFailed:
      'ಲಾಗಿನ್/ನೋಂದಣಿ ವಿಫಲವಾಗಿದೆ. ವಿವರಗಳನ್ನು ಪರಿಶೀಲಿಸಿ.',
    passwordMismatch: 'ಪಾಸ್‌ವರ್ಡ್‌ಗಳು ಹೊಂದಿಕೆಯಾಗುತ್ತಿಲ್ಲ.',
    pharmacyRegistrationSuccess:
      'ಔಷಧ ಅಂಗಡಿ ನೋಂದಣಿ admin approval ಗಾಗಿ ಕಳುಹಿಸಲಾಗಿದೆ.',
    pharmacyRegistrationFailed:
      'ಖಾತೆ ರಚಿಸಲಾಗಿದೆ, ಆದರೆ ಔಷಧ ಅಂಗಡಿ ನೋಂದಣಿ ಕಳುಹಿಸಲಾಗಲಿಲ್ಲ. Dashboard ನಲ್ಲಿ ಪೂರ್ಣಗೊಳಿಸಬಹುದು.',
    pendingApproval:
      'ನಿಮ್ಮ ಔಷಧ ಅಂಗಡಿ admin approval ಗಾಗಿ ಕಾಯುತ್ತಿದೆ.',
    noAdminRegistration:
      'Admin ಖಾತೆಗಳನ್ನು project administrator ಮಾತ್ರ ರಚಿಸುತ್ತಾರೆ.',

    localAvailability: 'ಹತ್ತಿರದ ಔಷಧ ಅಂಗಡಿಗಳ ಲಭ್ಯತೆ',
    findTitle: 'ನಿಮ್ಮ ಔಷಧಿ ಹುಡುಕಿ.',
    findNearby: 'ಹತ್ತಿರದಲ್ಲೇ ಹುಡುಕಿ.',
    patientIntro:
      'ಚಿಂತಾಮಣಿಯ ಸುತ್ತಮುತ್ತ ಔಷಧ ಅಂಗಡಿಗಳು ವರದಿ ಮಾಡಿದ ಲಭ್ಯತೆಯನ್ನು ನೋಡಿ. ಔಷಧ ಖರೀದಿಸಲು ಹತ್ತಿರದ ಅಂಗಡಿಗೆ ಭೇಟಿ ನೀಡಿ.',
    searchPlaceholder: 'ಔಷಧಿಯ ಹೆಸರನ್ನು ಹುಡುಕಿ...',
    tryLabel: 'ಇವುಗಳನ್ನು ನೋಡಿ:',
    nearYou: 'ನಿಮ್ಮ ಹತ್ತಿರದ ಲಭ್ಯತೆ',
    popular: 'ಜನಪ್ರಿಯ ಔಷಧಿಗಳು',
    resultsFor: 'ಹುಡುಕಾಟದ ಫಲಿತಾಂಶ',
    listings: 'ಔಷಧಿ ಪಟ್ಟಿಗಳು ·',
    pharmacies: 'ಔಷಧ ಅಂಗಡಿಗಳು',
    reported:
      'ಔಷಧ ಅಂಗಡಿ ವರದಿ ಮಾಡಿದ ಲಭ್ಯತೆ · ಇತ್ತೀಚಿನ ನವೀಕರಣ ತೋರಿಸಲಾಗಿದೆ',
    openToday: 'ಇಂದು ತೆರೆದಿದೆ',
    updated: 'ನವೀಕರಿಸಲಾಗಿದೆ',
    price: 'ಬೆಲೆ',
    available: 'ಲಭ್ಯವಿದೆ',
    limited: 'ಕಡಿಮೆ ಲಭ್ಯತೆ',
    unavailable: 'ಲಭ್ಯವಿಲ್ಲ',
    visitPharmacy: 'ಔಷಧ ಅಂಗಡಿಗೆ ಭೇಟಿ ನೀಡಿ',
    noResults: 'ಹೊಂದಾಣಿಕೆಯ ಔಷಧಿ ಸಿಗಲಿಲ್ಲ',
    tryAnother:
      'ಬೇರೆ ಹೆಸರು ಅಥವಾ ಅಕ್ಷರ ವಿನ್ಯಾಸದಿಂದ ಹುಡುಕಿ. ಹತ್ತಿರದ ಔಷಧ ಅಂಗಡಿಗೆ ನೇರವಾಗಿ ಕರೆ ಮಾಡಬಹುದು.',
    showPopular: 'ಜನಪ್ರಿಯ ಔಷಧಿಗಳನ್ನು ತೋರಿಸಿ',
    sampleData:
      'ಡೆಮೋ ಪಟ್ಟಿ. ಲಭ್ಯತೆ ಮತ್ತು ಬೆಲೆಗಳು ಮಾದರಿ ಮಾಹಿತಿ; ನೈಜ ಅಂಗಡಿ ದಾಸ್ತಾನು ಅಲ್ಲ.',
    rankingNote:
      'ದರ ಹಂಚುವ ಅಂಗಡಿಗಳು ಮೊದಲು · ಕಡಿಮೆ ಬೆಲೆ ಮೊದಲು · ಬೆಲೆ ಸಮನಾದರೆ ಹತ್ತಿರದ ಅಂಗಡಿ ಮೊದಲು',

    simpleDirect: 'ಸರಳ ವಿಧಾನ',
    journeyTitle: 'ಹುಡುಕಾಟದಿಂದ ಔಷಧ ಅಂಗಡಿವರೆಗೆ',
    searchStep: 'ಔಷಧಿ ಹುಡುಕಿ',
    searchStepText:
      'ಸ್ಥಳೀಯ ಪಟ್ಟಿಗಳನ್ನು ನೋಡಲು ಔಷಧಿಯ ಹೆಸರನ್ನು ನಮೂದಿಸಿ.',
    compareStep: 'ಲಭ್ಯತೆ ನೋಡಿ',
    compareStepText:
      'ಔಷಧ ಅಂಗಡಿ ಅನುಮತಿಸಿದರೆ ಮಾತ್ರ ದರಗಳು ಕಾಣಿಸುತ್ತವೆ.',
    visitStep: 'ಔಷಧ ಅಂಗಡಿಗೆ ಭೇಟಿ ನೀಡಿ',
    visitStepText:
      'ಔಷಧ ಖರೀದಿಸಲು ಹತ್ತಿರದ ಔಷಧ ಅಂಗಡಿಗೆ ಹೋಗಿ.',
    noOrders:
      'ಆರ್ಡರ್ ಇಲ್ಲ · ಕಾಯ್ದಿರಿಸುವಿಕೆ ಇಲ್ಲ · ಔಷಧ ಅಂಗಡಿಯಲ್ಲಿ ಖಚಿತಪಡಿಸಿ',
    footerQuote:
      'ಔಷಧಿಯ ಮಾಹಿತಿ ಸುಲಭವಾಗಿ ದೊರೆತರೆ ಉತ್ತಮ ಸೇವೆ ಸಾಧ್ಯ.',

    pharmacyDashboard: 'ಔಷಧ ಅಂಗಡಿ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್',
    patientView: 'ರೋಗಿಯ ಪರದೆ',
    pharmacyInventory: 'ಔಷಧ ಅಂಗಡಿ ದಾಸ್ತಾನು',
    manageListings: 'ನಿಮ್ಮ ಔಷಧಿ ಪಟ್ಟಿಯನ್ನು ನಿರ್ವಹಿಸಿ',
    manageIntro:
      'ನಿಮ್ಮ ಬೆಲೆ ಮತ್ತು ವರದಿಯಾದ ಪ್ರಮಾಣವನ್ನು ನವೀಕರಿಸಿ. ಬದಲಾವಣೆಗಳು ರೋಗಿಯ ಹುಡುಕಾಟದಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.',
    demoAccount: 'ಡೆಮೋ ಖಾತೆ',
    apiConnected: 'API ಸಂಪರ್ಕಗೊಂಡಿದೆ',
    showRates: 'ರೋಗಿಗಳಿಗೆ ಔಷಧಿ ದರಗಳನ್ನು ತೋರಿಸಿ',
    ratePermission:
      'ಈ ಔಷಧ ಅಂಗಡಿಯ ಮಾರಾಟದ ಬೆಲೆ ಮತ್ತು MRP ರೋಗಿಗಳಿಗೆ ತೋರಿಸಬೇಕೇ ಎಂದು ಆಯ್ಕೆಮಾಡಿ.',
    allowed: 'ಅನುಮತಿಸಲಾಗಿದೆ',
    hidden: 'ಮರೆಮಾಡಲಾಗಿದೆ',
    medicineCatalogue: 'ಔಷಧಿ ಪಟ್ಟಿ',
    catalogueIntro:
      'ಒಟ್ಟು ದಾಸ್ತಾನು ಇಲ್ಲಿ ಬದಲಿಸಿ; ಕೆಳಗಿನ ಪ್ರತಿ ಬ್ಯಾಚ್‌ನ ಸಂಖ್ಯೆ ಮತ್ತು ಅವಧಿ ಪ್ರತ್ಯೇಕವಾಗಿ ದಾಖಲಾಗುತ್ತದೆ.',
    medicine: 'ಔಷಧಿ',
    mrp: 'ಗರಿಷ್ಠ ಚಿಲ್ಲರೆ ಬೆಲೆ (₹)',
    sellingPrice: 'ಮಾರಾಟದ ಬೆಲೆ (₹)',
    totalStock: 'ಒಟ್ಟು ದಾಸ್ತಾನು',
    ratesAllowed: 'ದರಗಳನ್ನು ರೋಗಿಗಳಿಗೆ ತೋರಿಸಲು ಅನುಮತಿ ಇದೆ',
    ratesHidden: 'ದರಗಳನ್ನು ರೋಗಿಗಳಿಂದ ಮರೆಮಾಡಲಾಗಿದೆ',
    addedStockNeedsDetails:
      'ಹೊಸ ದಾಸ್ತಾನಿಗೆ ಬ್ಯಾಚ್ ವಿವರಗಳನ್ನು ಸೇರಿಸಿ.',
    lowStock: 'ಕಡಿಮೆ ದಾಸ್ತಾನು ಎಚ್ಚರಿಕೆ',
    reorderThreshold:
      'ಪ್ರತಿ ಔಷಧಿಗೆ ಮರುಆರ್ಡರ್ ಮಿತಿಯನ್ನು ಹೊಂದಿಸಿ.',
    needsAttention: 'ಗಮನ ಬೇಕು',
    currentAvailable: 'ಪ್ರಸ್ತುತ ಲಭ್ಯ',
    alertAt: 'ಎಚ್ಚರಿಕೆ ಮಿತಿ',
    units: 'ಘಟಕಗಳು',
    allAboveThreshold:
      'ಎಲ್ಲಾ ಔಷಧಿಗಳ ದಾಸ್ತಾನು ಮರುಆರ್ಡರ್ ಮಿತಿಗಿಂತ ಹೆಚ್ಚಿದೆ.',
    expiryWatch: 'ಬ್ಯಾಚ್ ಅವಧಿ ಮೇಲ್ವಿಚಾರಣೆ',
    batchDescription:
      'ಪ್ರತಿ ಸಾಲು ಒಂದು ಔಷಧಿ ಬ್ಯಾಚ್. ಹೊಸ ವಿತರಣೆಗೆ ಬೇರೆ ಬ್ಯಾಚ್ ಸಂಖ್ಯೆ ಇದ್ದರೆ ಹೊಸ ಸಾಲು ಸೇರಿಸಿ.',
    addBatch: '＋ ಬ್ಯಾಚ್ ಸೇರಿಸಿ',
    showExpiring: 'ಅವಧಿ ಮುಗಿಯುವ ಬ್ಯಾಚ್‌ಗಳನ್ನು ತೋರಿಸಿ',
    allDates: 'ಎಲ್ಲಾ ದಿನಾಂಕಗಳು',
    reminderByBatch:
      'ಪ್ರತಿ ಬ್ಯಾಚ್‌ಗೆ ಎಚ್ಚರಿಕೆ ಅವಧಿ ಆಯ್ಕೆಮಾಡಿ.',
    batchNumber: 'ಬ್ಯಾಚ್ ಸಂಖ್ಯೆ',
    mfgDate: 'ತಯಾರಿಕಾ ದಿನಾಂಕ',
    expiryDate: 'ಅವಧಿ ಮುಗಿಯುವ ದಿನಾಂಕ',
    batchMrp: 'ಬ್ಯಾಚ್ MRP (₹)',
    batchSellingPrice: 'ಬ್ಯಾಚ್ ಮಾರಾಟದ ಬೆಲೆ (₹)',
    batchQuantity: 'ಬ್ಯಾಚ್ ಪ್ರಮಾಣ',
    remindBefore: 'ಮುಂಚಿತ ಎಚ್ಚರಿಕೆ',
    incompleteBatch:
      'ಬ್ಯಾಚ್ ಸಂಖ್ಯೆ ಮತ್ತು ಅವಧಿ ನಮೂದಿಸಿ',
    expired: 'ಅವಧಿ ಮುಗಿದಿದೆ',
    daysAgo: 'ದಿನಗಳ ಹಿಂದೆ',
    reminderActive: 'ಎಚ್ಚರಿಕೆ ಸಕ್ರಿಯ',
    daysLeft: 'ದಿನಗಳು ಉಳಿದಿವೆ',
    noBatches:
      'ಈ ಅವಧಿಯಲ್ಲಿ ಬ್ಯಾಚ್ ಅವಧಿ ಮುಗಿಯುವುದಿಲ್ಲ. 180 ದಿನಗಳು ಅಥವಾ ಎಲ್ಲಾ ದಿನಾಂಕಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ.',
    expiredExcluded:
      'ಬ್ಯಾಚ್ ಸಂಖ್ಯೆ ಮತ್ತು ಅವಧಿ ನಮೂದಿಸುವವರೆಗೆ ಅಪೂರ್ಣ ಬ್ಯಾಚ್ ರೋಗಿಗಳಿಗೆ ಲಭ್ಯತೆಯಲ್ಲಿ ಕಾಣಿಸುವುದಿಲ್ಲ. ಇದು ಡೆಮೋ ಎಚ್ಚರಿಕೆ ಮಾತ್ರ; ಅಧಿಸೂಚನೆ ಕಳುಹಿಸುವುದಿಲ್ಲ.',
    days: 'ದಿನಗಳು',
    today: 'ಇಂದು',
    stockMovementToday: 'ಇಂದಿನ ದಾಸ್ತಾನು ಚಲನೆ',
    movementIntro:
      'ಅಂಗಡಿಗೆ ಬಂದ ಅಥವಾ ಅಂಗಡಿಯಿಂದ ಹೊರಹೋದ ಔಷಧಿಗಳನ್ನು ದಾಖಲಿಸಿ.',
    stockIn: 'ದಾಸ್ತಾನು ಒಳಬಂದಿದೆ',
    stockOut: 'ದಾಸ್ತಾನು ಹೊರಹೋಗಿದೆ',
    noMovements:
      'ಇನ್ನೂ ದಾಸ್ತಾನು ಚಲನೆಗಳಿಲ್ಲ. ಒಳಬಂದ ಅಥವಾ ಹೊರಹೋದ ಪ್ರಮಾಣ ದಾಖಲಿಸಲು ಬ್ಯಾಚ್ ಪ್ರಮಾಣ ಬದಲಿಸಿ.',
    newDelivery:
      'ಹೊಸ ವಿತರಣೆಗೆ ಬೇರೆ ಅವಧಿ ಇದ್ದರೆ ಬ್ಯಾಚ್ ಸೇರಿಸಿ.',
    saveUpdates: 'ಬದಲಾವಣೆಗಳನ್ನು ಉಳಿಸಿ',
    saving: 'ಉಳಿಸಲಾಗುತ್ತಿದೆ…',
    savedMessage:
      '✓ MediTrack ಡೇಟಾಬೇಸ್‌ಗೆ ಬದಲಾವಣೆಗಳನ್ನು ಉಳಿಸಲಾಗಿದೆ.',
    offlineMessage:
      'API ಸಂಪರ್ಕವಾಗುತ್ತಿಲ್ಲ. ಬದಲಾವಣೆಗಳು ಈ ಬ್ರೌಸರ್‌ನಲ್ಲಿ ಉಳಿದಿವೆ; backend ಆರಂಭಿಸಿ ಮತ್ತೆ ಉಳಿಸಿ.',
    shareFeedback: 'ಪ್ರತಿಕ್ರಿಯೆ ಹಂಚಿಕೊಳ್ಳಿ',
    feedbackPlaceholder:
      'ನಿಮ್ಮ ಭೇಟಿ ಹೇಗಿತ್ತು? (ಐಚ್ಛಿಕ ವಿವರಗಳು)',
    sendFeedback: 'ಪ್ರತಿಕ್ರಿಯೆ ಕಳುಹಿಸಿ',
    cancel: 'ರದ್ದುಮಾಡಿ',
    feedbackThanks:
      'ನಿಮ್ಮ ಭೇಟಿ ಪ್ರತಿಕ್ರಿಯೆಗೆ ಧನ್ಯವಾದಗಳು.',
    feedbackFailed:
      'ಪ್ರತಿಕ್ರಿಯೆ ಕಳುಹಿಸಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    recentFeedback: 'ರೋಗಿಗಳ ಇತ್ತೀಚಿನ ಪ್ರತಿಕ್ರಿಯೆ',
    feedbackEmpty: 'ಇನ್ನೂ ರೋಗಿಗಳ ಪ್ರತಿಕ್ರಿಯೆ ಇಲ್ಲ.',
    feedbackSending: 'ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ…',
    justNow: 'ಈಗಲೇ',
    minutesAgo: 'ನಿಮಿಷಗಳ ಹಿಂದೆ',
    hoursAgo: 'ಗಂಟೆಗಳ ಹಿಂದೆ',
    apiOffline: 'API ಸಂಪರ್ಕವಿಲ್ಲ',
    apiConnecting: 'ಸಂಪರ್ಕಿಸಲಾಗುತ್ತಿದೆ',
    ratesConfirm:
      'ದರ ಹಂಚಿಕೆಗೆ ಅನುಮತಿಸಿದಾಗ ಮಾತ್ರ ರೋಗಿಗಳಿಗೆ ದರ ಕಾಣಿಸುತ್ತದೆ. ಅಂತಿಮ ಬೆಲೆಯನ್ನು ಔಷಧ ಅಂಗಡಿಯಲ್ಲಿ ಖಚಿತಪಡಿಸಿಕೊಳ್ಳಬೇಕು.',
    controlsRates: 'ದರಗಳನ್ನು ಔಷಧ ಅಂಗಡಿ ನಿರ್ಧರಿಸುತ್ತದೆ',
    controlsRatesText:
      'ನಿಮ್ಮ ಔಷಧ ಅಂಗಡಿ MRP ಮತ್ತು ಮಾರಾಟದ ಬೆಲೆಯನ್ನು ನಿರ್ವಹಿಸುತ್ತದೆ. ದರ ತೋರಿಸಲು ಅನುಮತಿ ನೀಡಿದಾಗ ಮಾತ್ರ ರೋಗಿಗಳಿಗೆ ಕಾಣಿಸುತ್ತದೆ.',
  },
}
function App() {
  const initialResetToken =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search).get('resetToken') || ''
      : ''
  const [query, setQuery] = useState('')
  const [language, setLanguage] = useState('en')

  const t = (key) =>
    translations[language]?.[key] ?? translations.en[key] ?? key

  const formatUpdated = (value) => {
    if (language !== 'kn') return value

    if (value === 'just now') return 'ಈಗಲೇ'

    const minutes = value.match(/^(\d+) min ago$/)
    if (minutes) return `${minutes[1]} ನಿಮಿಷಗಳ ಹಿಂದೆ`

    const hours = value.match(/^(\d+) hr ago$/)
    if (hours) return `${hours[1]} ಗಂಟೆಗಳ ಹಿಂದೆ`

    return value
  }

  const [pharmacyMode, setPharmacyMode] = useState(false)

  const [authUser, setAuthUser] = useState(() =>
    readSaved('meditrack-user', null)
  )
  const [adminToken, setAdminToken] = useState(() =>
    readSaved('meditrack-admin-token', '')
  )

  const [authOpen, setAuthOpen] = useState(Boolean(initialResetToken))
  const [authView, setAuthView] = useState(initialResetToken ? 'reset' : 'login')
  const [resetToken, setResetToken] = useState(initialResetToken)
  const [authRole, setAuthRole] = useState('pharmacist')
  const [authMessage, setAuthMessage] = useState('')
  const [authError, setAuthError] = useState('')
  const [authBusy, setAuthBusy] = useState(false)

  const [authForm, setAuthForm] = useState({
    fullName: '',
    email: '',
    mobile: '',
    password: '',
    confirmPassword: '',
    pharmacyName: '',
    address: '',
    city: 'Chintamani',
    pincode: '563125',
    contactNumber: '',
    licenseNumber: '',
    licenseDocument: '',
  })

  const [licenseFileName, setLicenseFileName] = useState('')

  const [pharmacyData, setPharmacyData] = useState(() =>
    normalizePharmacies(
      readSaved('meditrack-pharmacy-data', initialPharmacies)
    )
  )

  const [selectedPharmacyId, setSelectedPharmacyId] = useState(() =>
    readSaved('meditrack-selected-pharmacy', 'sri-lakshmi-medicals')
  )

  const activeIndex = Math.max(
    0,
    pharmacyData.findIndex(
      (pharmacy) => pharmacy.id === selectedPharmacyId
    )
  )

  const activePharmacy = pharmacyData[activeIndex]

  const [joinForm, setJoinForm] = useState({
    name: '',
    area: '',
    phone: '',
    contact: '',
  })

  const [joinOpen, setJoinOpen] = useState(false)
  const [joinMessage, setJoinMessage] = useState('')
  const [saved, setSaved] = useState(false)
  const [apiStatus, setApiStatus] = useState('connecting')

  const isDemoAdmin =
    authUser?.role === 'admin' &&
    authUser?.email?.trim().toLowerCase() === DEMO_ADMIN_EMAIL.toLowerCase()

  const [adminView, setAdminView] = useState(false)
  const [pendingPharmacies, setPendingPharmacies] = useState([])
  const [adminActivity, setAdminActivity] = useState([])
  const [developmentResetUrl, setDevelopmentResetUrl] = useState('')
  const [adminLoading, setAdminLoading] = useState(false)
  const [adminMessage, setAdminMessage] = useState('')
  const [saving, setSaving] = useState(false)
  const [stockDrafts, setStockDrafts] = useState({})

  const [patientFeedback, setPatientFeedback] = useState(() =>
    readSaved('meditrack-patient-feedback', [])
  )

  const [feedbackState, setFeedbackState] = useState({})
  const [feedbackDrafts, setFeedbackDrafts] = useState({})
  const [feedbackOpen, setFeedbackOpen] = useState({})

  const [stockMovements, setStockMovements] = useState(() =>
    readSaved('meditrack-stock-movements', [])
  )

  const [batchQtyDrafts, setBatchQtyDrafts] = useState({})

  const [expiryBatches, setExpiryBatches] = useState(() =>
    normalizeExpiryBatches(
      readSaved('meditrack-expiry-batches', initialExpiryBatches),
      pharmacyData
    )
  )

  const [expiryFilter, setExpiryFilter] = useState(90)

  useEffect(() => {
    localStorage.setItem(
      'meditrack-pharmacy-data',
      JSON.stringify(pharmacyData)
    )
  }, [pharmacyData])

  useEffect(() => {
    localStorage.setItem(
      'meditrack-user',
      JSON.stringify(authUser)
    )
  }, [authUser])

  useEffect(() => {
    if (isDemoAdmin && authUser) {
      setAdminView(true)
    } else if (!isDemoAdmin) {
      setAdminView(false)
    }
  }, [authUser, isDemoAdmin])

  useEffect(() => {
    localStorage.setItem(
      'meditrack-selected-pharmacy',
      JSON.stringify(selectedPharmacyId)
    )
  }, [selectedPharmacyId])

  useEffect(() => {
    localStorage.setItem(
      'meditrack-stock-movements',
      JSON.stringify(stockMovements)
    )
  }, [stockMovements])

  useEffect(() => {
    localStorage.setItem(
      'meditrack-expiry-batches',
      JSON.stringify(expiryBatches)
    )
  }, [expiryBatches])

  useEffect(() => {
    localStorage.setItem(
      'meditrack-patient-feedback',
      JSON.stringify(patientFeedback)
    )
  }, [patientFeedback])

  useEffect(() => {
    let cancelled = false

    fetch(`${apiBaseUrl}/api/inventory`)
      .then((response) => {
        if (!response.ok) {
          throw new Error('Could not load project data')
        }

        return response.json()
      })
      .then((data) => {
        if (cancelled) return

        if (
          Array.isArray(data.pharmacyData) &&
          Array.isArray(data.expiryBatches) &&
          Array.isArray(data.stockMovements)
        ) {
          const savedPharmacies =
            normalizePharmacies(data.pharmacyData)

          setPharmacyData(savedPharmacies)

          setSelectedPharmacyId((current) =>
            savedPharmacies.some(
              (pharmacy) => pharmacy.id === current
            )
              ? current
              : savedPharmacies[0]?.id
          )

          setExpiryBatches(
            normalizeExpiryBatches(data.expiryBatches, savedPharmacies)
          )

          setStockMovements(data.stockMovements)

          setPatientFeedback(
            Array.isArray(data.patientFeedback)
              ? data.patientFeedback
              : []
          )

          setApiStatus('connected')
        } else {
          setApiStatus('offline')
        }
      })
      .catch(() => {
        if (!cancelled) {
          setApiStatus('offline')
        }
      })

    return () => {
      cancelled = true
    }
  }, [])

  const results = useMemo(() => {
    const term = query.trim().toLowerCase()

    const matches = pharmacyData
      .map((pharmacy) => ({
        ...pharmacy,

        matches: pharmacy.medicines
          .filter((medicine) =>
            medicine.name.toLowerCase().includes(term)
          )
          .map((medicine) => {
            const validBatches = expiryBatches
              .filter(
                (batch) =>
                  batch.pharmacyId === pharmacy.id &&
                  batch.medicine === medicine.name &&
                  batch.batch?.trim() &&
                  batch.expiry &&
                  daysUntil(batch.expiry) >= 0
              )

            const latestBatch = validBatches[0]

            return {
              ...medicine,
              displayStock: sellableStock(
                medicine,
                expiryBatches,
                pharmacy.id
              ),
              price: latestBatch?.sellingPrice ?? medicine.price,
              mrp: latestBatch?.mrp ?? medicine.mrp,
            }
          }),
      }))
      .filter(
        (pharmacy) => pharmacy.matches.length > 0
      )

    const comparablePrices =
      term &&
      new Set(
        matches.flatMap((pharmacy) =>
          pharmacy.matches.map(
            (medicine) => medicine.name
          )
        )
      ).size === 1

    const distanceValue = (pharmacy) =>
      Number.parseFloat(pharmacy.distance) ||
      Number.POSITIVE_INFINITY

    const listedPrice = (pharmacy) =>
      pharmacy.showRates
        ? Math.min(
            ...pharmacy.matches.map(
              (medicine) => medicine.price
            )
          )
        : Number.POSITIVE_INFINITY

    return matches.sort((a, b) => {
      if (a.showRates !== b.showRates) {
        return a.showRates ? -1 : 1
      }

      const aAvailable = a.matches.some(
        (medicine) => medicine.displayStock > 0
      )

      const bAvailable = b.matches.some(
        (medicine) => medicine.displayStock > 0
      )

      if (aAvailable !== bAvailable) {
        return aAvailable ? -1 : 1
      }

      if (
        comparablePrices &&
        listedPrice(a) !== listedPrice(b)
      ) {
        return listedPrice(a) - listedPrice(b)
      }

      return (
        distanceValue(a) -
        distanceValue(b)
      )
    })
  }, [query, pharmacyData, expiryBatches])

  const updateMedicine = (
    pharmacyIndex,
    medicineIndex,
    field,
    value
  ) => {
    setSaved(false)

    setPharmacyData((current) =>
      current.map((pharmacy, pIndex) =>
        pIndex !== pharmacyIndex
          ? pharmacy
          : {
              ...pharmacy,
              updated: 'just now',

              medicines: pharmacy.medicines.map(
                (medicine, mIndex) =>
                  mIndex !== medicineIndex
                    ? medicine
                    : {
                        ...medicine,
                        [field]: Math.max(
                          0,
                          Number(value)
                        ),
                      }
              ),
            }
      )
    )
  }

  const updateRatePermission = (allowed) => {
    setSaved(false)

    setPharmacyData((current) =>
      current.map((pharmacy) =>
        pharmacy.id === activePharmacy.id
          ? {
              ...pharmacy,
              showRates: allowed,
              updated: 'just now',
            }
          : pharmacy
      )
    )
  }

  const commitCatalogStock = (
    medicineIndex,
    value
  ) => {
    const medicine =
      activePharmacy.medicines[medicineIndex]

    const parsed =
      String(value).trim() === ''
        ? medicine.stock
        : Number(value)

    const nextStock = Number.isFinite(parsed)
      ? Math.max(0, Math.floor(parsed))
      : medicine.stock

    const difference =
      nextStock - medicine.stock

    if (difference > 0) {
      const newBatch = {
        id: Date.now(),
        pharmacyId: activePharmacy.id,
        medicine: medicine.name,
        batch: '',
        quantity: difference,
        expiry: '',
        reminderDays: 90,
      }

      setExpiryBatches((current) => [
        ...current,
        newBatch,
      ])

      setExpiryFilter(0)
    } else if (difference < 0) {
      let remainingToRemove =
        Math.abs(difference)

      const ordered = expiryBatches
        .map((batch, index) => ({
          batch,
          index,
        }))
        .filter(
          ({ batch }) =>
            batch.pharmacyId ===
              activePharmacy.id &&
            batch.medicine === medicine.name
        )
        .sort((a, b) => {
          const aMissing =
            !a.batch.batch ||
            !a.batch.expiry

          const bMissing =
            !b.batch.batch ||
            !b.batch.expiry

          if (aMissing !== bMissing) {
            return aMissing ? -1 : 1
          }

          return a.batch.expiry.localeCompare(
            b.batch.expiry
          )
        })

      const nextBatches = [...expiryBatches]

      for (const entry of ordered) {
        if (remainingToRemove <= 0) break

        const removed = Math.min(
          remainingToRemove,
          nextBatches[entry.index].quantity
        )

        nextBatches[entry.index] = {
          ...nextBatches[entry.index],
          quantity:
            nextBatches[entry.index].quantity -
            removed,
        }

        remainingToRemove -= removed
      }

      setExpiryBatches(nextBatches)
    }

    setPharmacyData((current) =>
      current.map((pharmacy) =>
        pharmacy.id !== activePharmacy.id
          ? pharmacy
          : {
              ...pharmacy,
              updated: 'just now',

              medicines:
                pharmacy.medicines.map(
                  (item, itemIndex) =>
                    itemIndex !== medicineIndex
                      ? item
                      : {
                          ...item,
                          stock: nextStock,
                        }
                ),
            }
      )
    )

    if (difference !== 0) {
      setStockMovements((current) => [
        {
          pharmacyId: activePharmacy.id,
          medicine: medicine.name,
          batch:
            difference > 0
              ? 'Details needed'
              : 'FEFO adjustment',
          direction:
            difference > 0
              ? 'Stock in'
              : 'Stock out',
          quantity: Math.abs(difference),
          date: dateAfterDays(0),
          time: new Date().toLocaleTimeString(
            [],
            {
              hour: '2-digit',
              minute: '2-digit',
            }
          ),
        },
        ...current,
      ].slice(0, 30))
    }

    setStockDrafts((current) => {
      const next = { ...current }
      delete next[medicine.name]
      return next
    })

    setSaved(false)
  }

  const today = dateAfterDays(0)

  const todayStockIn =
    stockMovements
      .filter(
        (movement) =>
          movement.pharmacyId ===
            activePharmacy.id &&
          movement.date === today &&
          movement.direction ===
            'Stock in'
      )
      .reduce(
        (total, movement) =>
          total + movement.quantity,
        0
      )

  const todayStockOut =
    stockMovements
      .filter(
        (movement) =>
          movement.pharmacyId ===
            activePharmacy.id &&
          movement.date === today &&
          movement.direction ===
            'Stock out'
      )
      .reduce(
        (total, movement) =>
          total + movement.quantity,
        0
      )

  const lowStockMedicines =
    activePharmacy.medicines.filter(
      (medicine) =>
        sellableStock(
          medicine,
          expiryBatches,
          activePharmacy.id
        ) <= medicine.threshold
    )

  const visibleExpiryBatches =
    expiryBatches
      .filter(
        (batch) =>
          batch.pharmacyId ===
          activePharmacy.id
      )
      .filter((batch) => {
        const remainingDays =
          daysUntil(batch.expiry)

        return (
          expiryFilter === 0 ||
          (remainingDays >= 0 &&
            remainingDays <= expiryFilter)
        )
      })
      .sort((a, b) =>
        a.expiry.localeCompare(b.expiry)
      )

  const updateBatchReminder = (
    batchId,
    days
  ) => {
    setExpiryBatches((current) =>
      current.map((batch) =>
        batch.id === batchId
          ? {
              ...batch,
              reminderDays: Number(days),
            }
          : batch
      )
    )

    setSaved(false)
  }

  const syncCatalogFromBatches = (batches, pharmacies) =>
    pharmacies.map((pharmacy) => {
      const pharmacyBatches = batches.filter(
        (batch) => batch.pharmacyId === pharmacy.id
      )

      const medicineNames = [
        ...new Set([
          ...pharmacy.medicines.map((medicine) => medicine.name),
          ...pharmacyBatches
            .map((batch) => String(batch.medicine || '').trim())
            .filter(Boolean),
        ]),
      ]

      return {
        ...pharmacy,
        updated: 'just now',
        medicines: medicineNames.map((name) => {
          const existing = pharmacy.medicines.find(
            (medicine) => medicine.name === name
          )

          const medicineBatches = pharmacyBatches.filter(
            (batch) => batch.medicine === name
          )

          const totalBatchStock = medicineBatches.reduce(
            (total, batch) => total + Number(batch.quantity || 0),
            0
          )

          const pricedBatch = [...medicineBatches]
            .reverse()
            .find(
              (batch) =>
                Number.isFinite(Number(batch.mrp)) ||
                Number.isFinite(Number(batch.sellingPrice))
            )

          return {
            ...(existing || {
              name,
              mrp: 0,
              price: 0,
              stock: 0,
              threshold: 5,
            }),
            name,
            mrp: pricedBatch
              ? Number(pricedBatch.mrp ?? existing?.mrp ?? 0)
              : Number(existing?.mrp ?? 0),
            price: pricedBatch
              ? Number(
                  pricedBatch.sellingPrice ??
                    existing?.price ??
                    0
                )
              : Number(existing?.price ?? 0),
            stock: totalBatchStock,
          }
        }),
      }
    })

  const updateExpiryBatch = (
    batchId,
    field,
    value
  ) => {
    const batch = expiryBatches.find((item) => item.id === batchId)
    if (!batch) return

    const nextValue =
      field === 'quantity' || field === 'mrp' || field === 'sellingPrice'
        ? Math.max(0, Number(value) || 0)
        : value

    const nextBatches = expiryBatches.map((item) =>
      item.id === batchId
        ? { ...item, [field]: nextValue }
        : item
    )

    if (field === 'quantity') {
      const difference = nextValue - Number(batch.quantity || 0)

      if (difference !== 0) {
        setStockMovements((current) => [
          {
            pharmacyId: activePharmacy.id,
            medicine: batch.medicine,
            batch: batch.batch || 'Details needed',
            direction: difference > 0 ? 'Stock in' : 'Stock out',
            quantity: Math.abs(difference),
            date: dateAfterDays(0),
            time: new Date().toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            }),
          },
          ...current,
        ].slice(0, 100))
      }
    }

    setExpiryBatches(nextBatches)
    setPharmacyData((current) =>
      syncCatalogFromBatches(nextBatches, current)
    )

    setSaved(false)
  }

  const addExpiryBatch = () => {
    const medicine = activePharmacy.medicines[0]

    setExpiryBatches((current) => [
      ...current,
      {
        id: Date.now(),
        pharmacyId: activePharmacy.id,
        medicine: medicine?.name || '',
        batch: '',
        mfg: '',
        expiry: '',
        mrp: medicine?.mrp || 0,
        sellingPrice: medicine?.price || 0,
        quantity: 0,
        reminderDays: 90,
      },
    ])

    setExpiryFilter(0)
    setSaved(false)
  }

  const saveInventory = async () => {
    setSaving(true)
    setSaved(false)

    try {
      const response = await fetch(
        `${apiBaseUrl}/api/inventory`,
        {
          method: 'PUT',
          headers: {
            'Content-Type':
              'application/json',
          },
          body: JSON.stringify({
            pharmacyData,
            expiryBatches,
            stockMovements,
            patientFeedback,
            updatedBy: authUser?.email || 'Unknown user',
          }),
        }
      )

      if (!response.ok) {
        throw new Error('Save failed')
      }

      setApiStatus('connected')
      setSaved(true)
    } catch {
      setApiStatus('offline')
    } finally {
      setSaving(false)
    }
  }

  const addPharmacy = async (event) => {
    event.preventDefault()

    const name =
      joinForm.name.trim()

    const area =
      joinForm.area.trim()

    const phone =
      joinForm.phone.trim()

    if (!name || !area || !phone) {
      setJoinMessage(
        'Enter the pharmacy name, area, and contact number.'
      )
      return
    }

    const id = makePharmacyId(name)

    if (
      pharmacyData.some(
        (pharmacy) =>
          pharmacy.id === id
      )
    ) {
      setJoinMessage(
        'This pharmacy is already listed. Select it from the pharmacy list above.'
      )
      return
    }

    const medicines = [
      ...new Set(
        initialPharmacies.flatMap(
          (pharmacy) =>
            pharmacy.medicines.map(
              (medicine) =>
                medicine.name
            )
        )
      ),
    ].map((medicineName) => ({
      name: medicineName,
      mrp: 0,
      price: 0,
      stock: 0,
      threshold: 5,
    }))

    const pharmacy = {
      id,
      name,
      area,
      distance: '— km',
      phone,
      contact:
        joinForm.contact.trim(),
      updated: 'just now',
      showRates: false,
      medicines,
    }

    const nextPharmacies = [
      ...pharmacyData,
      pharmacy,
    ]

    setPharmacyData(
      nextPharmacies
    )

    setSelectedPharmacyId(id)

    setJoinForm({
      name: '',
      area: '',
      phone: '',
      contact: '',
    })

    setJoinMessage(
      'Pharmacy added. Rates are hidden and stock is zero. Add real products, batch details, prices, and stock before sharing the patient view.'
    )

    setJoinOpen(false)
    setSaved(false)

    try {
      const response = await fetch(
        `${apiBaseUrl}/api/inventory`,
        {
          method: 'PUT',
          headers: {
            'Content-Type':
              'application/json',
          },
          body: JSON.stringify({
            pharmacyData:
              nextPharmacies,
            expiryBatches,
            stockMovements,
            patientFeedback,
            updatedBy: authUser?.email || 'Unknown user',
          }),
        }
      )

      if (!response.ok) {
        throw new Error(
          'Save failed'
        )
      }

      setApiStatus('connected')
      setSaved(true)
    } catch {
      setApiStatus('offline')

      setJoinMessage(
        'Pharmacy was added in this browser. Start the backend and press Save updates to store it in the database.'
      )
    }
  }

  const openAuth = (
    view = 'login',
    role = 'pharmacist'
  ) => {
    setAuthView(view)
    setAuthRole(role)
    setAuthOpen(true)
    setAuthMessage('')
    setAuthError('')
  }

  const closeAuth = () => {
    if (authBusy) return

    setAuthOpen(false)
    setAuthMessage('')
    setAuthError('')
  }

  const handleAuthInput = (
    field,
    value
  ) => {
    setAuthForm((current) => ({
      ...current,
      [field]: value,
    }))

    setAuthError('')
  }

  const handleLicenseFile = (
    event
  ) => {
    const file =
      event.target.files?.[0]

    if (!file) {
      setLicenseFileName('')
      handleAuthInput(
        'licenseDocument',
        ''
      )
      return
    }

    setLicenseFileName(
      file.name
    )

    const reader =
      new FileReader()

    reader.onload = () =>
      handleAuthInput(
        'licenseDocument',
        String(
          reader.result || ''
        )
      )

    reader.onerror = () =>
      setAuthError(
        'Could not read the selected document.'
      )

    reader.readAsDataURL(file)
  }

  const loadAdminPending = async () => {
    if (!isDemoAdmin) {
      setAdminView(false)
      return
    }

    setAdminLoading(true)
    setAdminMessage('')

    try {
      const headers = { Authorization: `Bearer ${adminToken}` }
      const [pendingResponse, activityResponse] = await Promise.all([
        fetch(
        `${apiBaseUrl}/api/admin/pharmacies/pending`,
          { headers }
        ),
        fetch(`${apiBaseUrl}/api/admin/activity`, { headers }),
      ])
      const [data, activityData] = await Promise.all([
        pendingResponse.json().catch(() => ({})),
        activityResponse.json().catch(() => ({})),
      ])

      if (!pendingResponse.ok || !activityResponse.ok) {
        throw new Error(data.message || 'Could not load pending pharmacies.')
      }

      setPendingPharmacies(data.pharmacies || data || [])
      setAdminActivity(activityData.events || [])
    } catch (error) {
      setAdminMessage(error.message || 'Could not load pending pharmacies.')
    } finally {
      setAdminLoading(false)
    }
  }

  const updatePharmacyApproval = async (pharmacyId, action) => {
    if (!isDemoAdmin) return

    setAdminLoading(true)
    setAdminMessage('')

    try {
      const response = await fetch(
        `${apiBaseUrl}/api/admin/pharmacies/${pharmacyId}/${action}`,
        {
          method: 'PATCH',
          headers: { Authorization: `Bearer ${adminToken}` },
        }
      )
      const data = await response.json().catch(() => ({}))

      if (!response.ok) {
        throw new Error(data.message || `Could not ${action} pharmacy.`)
      }

      setAdminMessage(
        action === 'approve'
          ? '✓ Pharmacy approved successfully.'
          : '✓ Pharmacy rejected successfully.'
      )
      await loadAdminPending()
    } catch (error) {
      setAdminMessage(error.message || 'Admin action failed.')
      setAdminLoading(false)
    }
  }

  const describeAdminActivity = (event) => {
    if (event.type === 'account_registered') {
      return `${event.role} account registered · ${event.email}`
    }
    if (event.type === 'pharmacy_submitted') {
      return `Pharmacy application submitted · ${event.pharmacyName} · ${event.email}`
    }
    if (event.type === 'pharmacy_approved' || event.type === 'pharmacy_rejected') {
      return `Pharmacy ${event.type.replace('pharmacy_', '')} · ${event.pharmacyName} · ${event.email}`
    }
    if (event.type === 'inventory_updated') {
      return `Inventory updated by ${event.actorEmail} · ${event.pharmacyCount} pharmacies, ${event.batchCount} batches`
    }
    if (event.type === 'patient_feedback') {
      return `Patient feedback · ${event.medicineName} at ${event.pharmacyName}: ${event.comment}`
    }
    return event.type
  }

  // =====================================================
  // FIXED LOGIN FUNCTION
  // =====================================================

  const loginUser = async (event) => {
    event.preventDefault()

    setAuthBusy(true)
    setAuthError('')
    setAuthMessage('')

    try {
      const response =
        await fetch(
          `${apiBaseUrl}/api/auth/login`,
          {
            method: 'POST',
            headers: {
              'Content-Type':
                'application/json',
            },

            body: JSON.stringify({
              emailOrMobile:
                authForm.email.trim() ||
                authForm.mobile.trim(),

              password:
                authForm.password,
            }),
          }
        )

      const data =
        await response.json()
          .catch(() => ({}))

      if (!response.ok) {
        throw new Error(
          data.message ||
            data.error ||
            t('authFailed')
        )
      }

      const user =
        data.user || data

      setAuthUser(user)

      localStorage.setItem(
        'meditrack-user',
        JSON.stringify(user)
      )

      const nextAdminToken = user.role === 'admin' ? data.token : ''
      setAdminToken(nextAdminToken)
      if (nextAdminToken) {
        localStorage.setItem('meditrack-admin-token', nextAdminToken)
      } else {
        localStorage.removeItem('meditrack-admin-token')
      }

      setAuthOpen(false)
      setAuthMessage('')
      setAuthError('')

      if (
        user.role === 'pharmacist'
      ) {
        setPharmacyMode(true)
      } else {
        setPharmacyMode(false)
      }

      if (user.role === 'admin') {
        setAdminView(true)
      } else {
        setAdminView(false)
      }

    } catch (error) {
      setAuthError(
        error.message ||
          t('authFailed')
      )
    } finally {
      setAuthBusy(false)
    }
  }

  const requestPasswordReset = async (event) => {
    event.preventDefault()
    setAuthBusy(true)
    setAuthError('')
    setAuthMessage('')
    try {
      const response = await fetch(`${apiBaseUrl}/api/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: authForm.email.trim() }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.message || 'Could not request a reset link.')
      setAuthMessage(data.message)
      setDevelopmentResetUrl(data.developmentResetUrl || '')
    } catch (error) {
      setAuthError(error.message || 'Could not request a reset link.')
    } finally {
      setAuthBusy(false)
    }
  }

  const submitPasswordReset = async (event) => {
    event.preventDefault()
    if (authForm.password !== authForm.confirmPassword) {
      setAuthError(t('passwordMismatch'))
      return
    }
    setAuthBusy(true)
    setAuthError('')
    setAuthMessage('')
    try {
      const response = await fetch(`${apiBaseUrl}/api/auth/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: resetToken, password: authForm.password }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.message || 'Could not reset password.')
      setAuthView('login')
      setResetToken('')
      setAuthForm((current) => ({ ...current, password: '', confirmPassword: '' }))
      window.history.replaceState({}, document.title, window.location.pathname)
      setAuthMessage(data.message)
    } catch (error) {
      setAuthError(error.message || 'Could not reset password.')
    } finally {
      setAuthBusy(false)
    }
  }

  // =====================================================
  // REGISTRATION
  // =====================================================

  const registerUser = async (
    event
  ) => {
    event.preventDefault()

    if (
      authForm.password !==
      authForm.confirmPassword
    ) {
      setAuthError(
        t('passwordMismatch')
      )
      return
    }

    if (
      authRole === 'pharmacist' &&
      (
        !authForm.pharmacyName.trim() ||
        !authForm.licenseNumber.trim() ||
        !authForm.contactNumber.trim()
      )
    ) {
      setAuthError(
        'Enter pharmacy name, license number, and pharmacy contact number.'
      )
      return
    }

    setAuthBusy(true)
    setAuthError('')
    setAuthMessage('')

    try {
      // -----------------------------------------------
      // CREATE USER ACCOUNT
      // -----------------------------------------------

      const accountResponse =
        await fetch(
          `${apiBaseUrl}/api/auth/register`,
          {
            method: 'POST',
            headers: {
              'Content-Type':
                'application/json',
            },

            body: JSON.stringify({
              fullName:
                authForm.fullName.trim(),

              email:
                authForm.email.trim(),

              mobile:
                authForm.mobile.trim(),

              password:
                authForm.password,

              confirmPassword:
                authForm.confirmPassword,

              role:
                authRole,
            }),
          }
        )

      const accountData =
        await accountResponse
          .json()
          .catch(() => ({}))

      if (!accountResponse.ok) {
        throw new Error(
          accountData.message ||
            accountData.error ||
            t('authFailed')
        )
      }

      const user =
        accountData.user ||
        accountData

      // -----------------------------------------------
      // PHARMACIST REGISTRATION
      // -----------------------------------------------

      if (
        authRole === 'pharmacist'
      ) {
        const pharmacyResponse =
          await fetch(
            `${apiBaseUrl}/api/pharmacies/register`,
            {
              method: 'POST',
              headers: {
                'Content-Type':
                  'application/json',
              },

              body: JSON.stringify({
                pharmacistId:
                  user.id ||
                  user._id,

                pharmacyName:
                  authForm.pharmacyName.trim(),

                licenseNumber:
                  authForm.licenseNumber.trim(),

                address:
                  authForm.address.trim(),

                city:
                  authForm.city.trim(),

                pincode:
                  authForm.pincode.trim(),

                contactNumber:
                  authForm.contactNumber.trim(),

                licenseDocument:
                  authForm.licenseDocument ||
                  licenseFileName ||
                  '',
              }),
            }
          )

        const pharmacyDataResponse =
          await pharmacyResponse
            .json()
            .catch(() => ({}))

        if (!pharmacyResponse.ok) {
          setAuthError(
            pharmacyDataResponse.message ||
              t('pharmacyRegistrationFailed')
          )
          return
        }

        // IMPORTANT:
        // Do NOT automatically log pharmacist in.
        // Pharmacy must be approved by admin first.

        setAuthMessage(
          'Pharmacist account created successfully. Your pharmacy registration is submitted and is waiting for admin approval. You can log in after approval.'
        )

        setAuthError('')

        setAuthView('login')

        setAuthForm(
          (current) => ({
            ...current,
            password: '',
            confirmPassword: '',
          })
        )

        setLicenseFileName('')

        return
      }

      // -----------------------------------------------
      // PATIENT REGISTRATION
      // -----------------------------------------------

      setAuthMessage(
        'Account created successfully. You can now log in with your email/mobile and password.'
      )

      setAuthError('')

      setAuthView('login')

      setAuthForm(
        (current) => ({
          ...current,
          password: '',
          confirmPassword: '',
        })
      )

    } catch (error) {
      setAuthError(
        error.message ||
          t('authFailed')
      )
    } finally {
      setAuthBusy(false)
    }
  }

  const logoutUser = () => {
    setAuthUser(null)
    setAdminToken('')
    setPharmacyMode(false)
    setAdminView(false)
    setPendingPharmacies([])

    localStorage.removeItem(
      'meditrack-user'
    )
    localStorage.removeItem('meditrack-admin-token')
  }

  // =====================================================
  // AUTH MODAL
  // =====================================================

  const authModal = authOpen ? (
    <>
      <style>{`
        .auth-overlay{
          position:fixed;
          inset:0;
          z-index:1000;
          display:flex;
          align-items:center;
          justify-content:center;
          padding:24px;
          background:rgba(15,23,42,.58);
          backdrop-filter:blur(8px)
        }

        .auth-card{
          position:relative;
          width:min(720px,100%);
          max-height:92vh;
          overflow:auto;
          background:#fff;
          border:1px solid rgba(15,23,42,.12);
          border-radius:24px;
          box-shadow:0 30px 90px rgba(15,23,42,.28);
          padding:28px
        }

        .auth-close{
          position:absolute;
          right:16px;
          top:14px;
          border:0;
          background:transparent;
          font-size:30px;
          line-height:1;
          cursor:pointer;
          color:#64748b
        }

        .auth-brand{
          display:flex;
          align-items:center;
          gap:12px;
          margin-bottom:20px
        }

        .auth-brand .brand-mark{
          display:grid;
          place-items:center;
          width:42px;
          height:42px;
          border-radius:12px;
          background:#0f766e;
          color:#fff;
          font-weight:800
        }

        .auth-brand b{
          display:block;
          font-size:22px
        }

        .auth-brand small{
          display:block;
          color:#64748b;
          margin-top:2px
        }

        .auth-tabs,
        .role-picker{
          display:grid;
          grid-template-columns:1fr 1fr;
          gap:8px;
          margin-bottom:18px
        }

        .auth-tabs button,
        .role-picker button{
          border:1px solid #dbe3ea;
          background:#f8fafc;
          color:#475569;
          border-radius:12px;
          padding:11px 14px;
          font-weight:700;
          cursor:pointer
        }

        .auth-tabs button.active,
        .role-picker button.active{
          background:#0f766e;
          color:#fff;
          border-color:#0f766e
        }

        .auth-form{
          display:grid;
          gap:14px
        }

        .auth-form label{
          display:grid;
          gap:7px;
          color:#334155;
          font-size:13px;
          font-weight:700
        }

        .auth-form input{
          width:100%;
          box-sizing:border-box;
          border:1px solid #cbd5e1;
          border-radius:10px;
          padding:11px 12px;
          font:inherit;
          font-weight:400;
          outline:none
        }

        .auth-form input:focus{
          border-color:#0f766e;
          box-shadow:0 0 0 3px rgba(15,118,110,.1)
        }

        .auth-form input[type=file]{
          padding:8px
        }

        .auth-grid{
          display:grid;
          grid-template-columns:1fr 1fr;
          gap:12px
        }

        .auth-divider{
          font-size:12px;
          font-weight:800;
          text-transform:uppercase;
          letter-spacing:.08em;
          color:#64748b;
          padding-top:8px;
          border-top:1px solid #e2e8f0
        }

        .auth-submit{
          border:0;
          border-radius:12px;
          padding:13px 16px;
          background:#0f766e;
          color:#fff;
          font-weight:800;
          cursor:pointer
        }

        .auth-submit:disabled{
          opacity:.6;
          cursor:not-allowed
        }

        .auth-switch{
          margin:0;
          text-align:center;
          color:#64748b;
          font-size:13px
        }

        .auth-switch button{
          border:0;
          background:none;
          color:#0f766e;
          font-weight:800;
          cursor:pointer
        }

        .auth-or{
          display:flex;
          align-items:center;
          gap:10px;
          color:#94a3b8;
          font-size:11px
        }

        .auth-or:before,
        .auth-or:after{
          content:"";
          height:1px;
          background:#e2e8f0;
          flex:1
        }

        .auth-success,
        .auth-error{
          padding:11px 12px;
          border-radius:10px;
          margin-bottom:14px;
          font-size:13px
        }

        .auth-success{
          background:#ecfdf5;
          color:#047857;
          border:1px solid #a7f3d0
        }

        .auth-error{
          background:#fef2f2;
          color:#b91c1c;
          border:1px solid #fecaca
        }

        .auth-note{
          margin:0;
          color:#64748b;
          font-size:12px;
          line-height:1.5
        }

        .top-account{
          display:flex;
          align-items:center;
          gap:8px
        }

        .top-account>span{
          font-size:12px;
          color:#64748b;
          max-width:180px;
          overflow:hidden;
          text-overflow:ellipsis;
          white-space:nowrap
        }

        @media(max-width:640px){
          .auth-overlay{
            padding:10px
          }

          .auth-card{
            padding:20px;
            border-radius:18px
          }

          .auth-grid{
            grid-template-columns:1fr
          }

          .top-account>span{
            display:none
          }
        }
      `}</style>

      <div
        className="auth-overlay"
        role="dialog"
        aria-modal="true"
        aria-label="MediTrack account"
      >
        <div className="auth-card">

          <button
            className="auth-close"
            type="button"
            onClick={closeAuth}
            disabled={authBusy}
          >
            ×
          </button>

          <div className="auth-brand">
            <span className="brand-mark">
              ✚
            </span>

            <div>
              <b>MediTrack</b>
              <small>
                {authView === 'login'
                  ? t('login')
                  : authView === 'register'
                    ? t('register')
                    : authView === 'forgot'
                      ? 'Forgot password'
                      : 'Set a new password'}
              </small>
            </div>
          </div>

          <div className="auth-tabs">

            <button
              className={
                authView === 'login'
                  ? 'active'
                  : ''
              }
              type="button"
              onClick={() => {
                setAuthView('login')
                setAuthError('')
                setAuthMessage('')
              }}
            >
              {t('login')}
            </button>

            <button
              className={
                authView === 'register'
                  ? 'active'
                  : ''
              }
              type="button"
              onClick={() => {
                setAuthView('register')
                setAuthError('')
                setAuthMessage('')
              }}
            >
              {t('register')}
            </button>

          </div>

          {authMessage && (
            <div
              className="auth-success"
              role="status"
            >
              {authMessage}
              {developmentResetUrl && (
                <p style={{ margin: '8px 0 0' }}>
                  <a href={developmentResetUrl}>Open password reset link</a>
                </p>
              )}
            </div>
          )}

          {authError && (
            <div
              className="auth-error"
              role="alert"
            >
              {authError}
            </div>
          )}

          {/* LOGIN */}

          {authView === 'login' ? (

            <form
              className="auth-form"
              onSubmit={loginUser}
            >

              <label>
                {t('email')}

                <input
                  type="email"
                  value={authForm.email}
                  onChange={(event) =>
                    handleAuthInput(
                      'email',
                      event.target.value
                    )
                  }
                  placeholder="name@example.com"
                />
              </label>

              <div className="auth-or">
                <span>OR</span>
              </div>

              <label>
                {t('mobile')}

                <input
                  type="tel"
                  value={authForm.mobile}
                  onChange={(event) =>
                    handleAuthInput(
                      'mobile',
                      event.target.value
                    )
                  }
                  placeholder="9876543210"
                />
              </label>

              <label>
                {t('password')}

                <input
                  required
                  type="password"
                  value={authForm.password}
                  onChange={(event) =>
                    handleAuthInput(
                      'password',
                      event.target.value
                    )
                  }
                  placeholder="Enter password"
                />
              </label>

              <button
                className="auth-submit"
                type="submit"
                disabled={authBusy}
              >
                {authBusy
                  ? 'Please wait...'
                  : t('login')}
              </button>

              <p className="auth-switch">
                <button
                  type="button"
                  onClick={() => {
                    setAuthView('forgot')
                    setAuthError('')
                    setAuthMessage('')
                  }}
                >
                  Forgot password?
                </button>
              </p>

              <p className="auth-switch">
                {t('needAccount')}{' '}

                <button
                  type="button"
                  onClick={() => {
                    setAuthView('register')
                    setAuthError('')
                    setAuthMessage('')
                  }}
                >
                  {t('register')}
                </button>
              </p>

            </form>

          ) : authView === 'register' ? (

            /* REGISTER */

            <form
              className="auth-form"
              onSubmit={registerUser}
            >

              <div className="role-picker">

                <button
                  type="button"
                  className={
                    authRole === 'patient'
                      ? 'active'
                      : ''
                  }
                  onClick={() =>
                    setAuthRole('patient')
                  }
                >
                  {t('patient')}
                </button>

                <button
                  type="button"
                  className={
                    authRole === 'pharmacist'
                      ? 'active'
                      : ''
                  }
                  onClick={() =>
                    setAuthRole('pharmacist')
                  }
                >
                  {t('pharmacist')}
                </button>

              </div>

              <div className="auth-grid">

                <label>
                  {t('fullName')}

                  <input
                    required
                    value={
                      authForm.fullName
                    }
                    onChange={(event) =>
                      handleAuthInput(
                        'fullName',
                        event.target.value
                      )
                    }
                    placeholder="Enter full name"
                  />
                </label>

                <label>
                  {t('email')}

                  <input
                    required
                    type="email"
                    value={
                      authForm.email
                    }
                    onChange={(event) =>
                      handleAuthInput(
                        'email',
                        event.target.value
                      )
                    }
                    placeholder="name@example.com"
                  />
                </label>

              </div>

              <div className="auth-grid">

                <label>
                  {t('mobile')}

                  <input
                    required
                    type="tel"
                    value={
                      authForm.mobile
                    }
                    onChange={(event) =>
                      handleAuthInput(
                        'mobile',
                        event.target.value
                      )
                    }
                    placeholder="9876543210"
                  />
                </label>

                <label>
                  {t('password')}

                  <input
                    required
                    type="password"
                    value={
                      authForm.password
                    }
                    onChange={(event) =>
                      handleAuthInput(
                        'password',
                        event.target.value
                      )
                    }
                    placeholder="Create password"
                  />
                </label>

              </div>

              <label>
                {t('confirmPassword')}

                <input
                  required
                  type="password"
                  value={
                    authForm.confirmPassword
                  }
                  onChange={(event) =>
                    handleAuthInput(
                      'confirmPassword',
                      event.target.value
                    )
                  }
                  placeholder="Confirm password"
                />
              </label>

              {authRole === 'pharmacist' && (
                <>
                  <div className="auth-divider">
                    Pharmacy details
                  </div>

                  <div className="auth-grid">

                    <label>
                      {t('pharmacyName')}

                      <input
                        required
                        value={
                          authForm.pharmacyName
                        }
                        onChange={(event) =>
                          handleAuthInput(
                            'pharmacyName',
                            event.target.value
                          )
                        }
                        placeholder="Sarvodaya Medicals"
                      />
                    </label>

                    <label>
                      {t('licenseNumber')}

                      <input
                        required
                        value={
                          authForm.licenseNumber
                        }
                        onChange={(event) =>
                          handleAuthInput(
                            'licenseNumber',
                            event.target.value
                          )
                        }
                        placeholder="KA-MED-12345"
                      />
                    </label>

                  </div>

                  <div className="auth-grid">

                    <label>
                      {t('city')}

                      <input
                        required
                        value={
                          authForm.city
                        }
                        onChange={(event) =>
                          handleAuthInput(
                            'city',
                            event.target.value
                          )
                        }
                      />
                    </label>

                    <label>
                      {t('pincode')}

                      <input
                        required
                        inputMode="numeric"
                        value={
                          authForm.pincode
                        }
                        onChange={(event) =>
                          handleAuthInput(
                            'pincode',
                            event.target.value
                          )
                        }
                        placeholder="563125"
                      />
                    </label>

                  </div>

                  <div className="auth-grid">

                    <label>
                      {t('contactNumber')}

                      <input
                        required
                        type="tel"
                        value={
                          authForm.contactNumber
                        }
                        onChange={(event) =>
                          handleAuthInput(
                            'contactNumber',
                            event.target.value
                          )
                        }
                        placeholder="9876543210"
                      />
                    </label>

                    <label>
                      {t('licenseDocument')}

                      <input
                        type="file"
                        accept=".pdf,.jpg,.jpeg,.png"
                        onChange={
                          handleLicenseFile
                        }
                      />

                      <small>
                        {licenseFileName ||
                          t('noFile')}
                      </small>
                    </label>

                  </div>

                  <label>
                    {t('address')}

                    <input
                      required
                      value={
                        authForm.address
                      }
                      onChange={(event) =>
                        handleAuthInput(
                          'address',
                          event.target.value
                        )
                      }
                      placeholder="Near KSRTC Bus Stand, Chintamani"
                    />
                  </label>

                  <p className="auth-note">
                    {t('documentNote')}
                  </p>

                </>
              )}

              <button
                className="auth-submit"
                type="submit"
                disabled={authBusy}
              >
                {authBusy
                  ? t('creatingAccount')
                  : t('createAccount')}
              </button>

              <p className="auth-switch">
                {t('haveAccount')}{' '}

                <button
                  type="button"
                  onClick={() => {
                    setAuthView('login')
                    setAuthError('')
                    setAuthMessage('')
                  }}
                >
                  {t('login')}
                </button>
              </p>

            </form>
          ) : authView === 'forgot' ? (
            <form className="auth-form" onSubmit={requestPasswordReset}>
              <p className="auth-note">Enter the email on your account. If it is registered, we’ll send a password reset link.</p>
              <label>
                {t('email')}
                <input
                  required
                  type="email"
                  value={authForm.email}
                  onChange={(event) => handleAuthInput('email', event.target.value)}
                  placeholder="name@example.com"
                />
              </label>
              <button className="auth-submit" type="submit" disabled={authBusy}>
                {authBusy ? 'Sending…' : 'Send reset link'}
              </button>
              <p className="auth-switch">
                <button type="button" onClick={() => { setAuthView('login'); setAuthError(''); setAuthMessage('') }}>
                  Back to login
                </button>
              </p>
            </form>
          ) : (
            <form className="auth-form" onSubmit={submitPasswordReset}>
              <p className="auth-note">Choose a new password for your account.</p>
              <label>
                New password
                <input
                  required
                  minLength={6}
                  type="password"
                  value={authForm.password}
                  onChange={(event) => handleAuthInput('password', event.target.value)}
                  autoComplete="new-password"
                />
              </label>
              <label>
                Confirm new password
                <input
                  required
                  minLength={6}
                  type="password"
                  value={authForm.confirmPassword}
                  onChange={(event) => handleAuthInput('confirmPassword', event.target.value)}
                  autoComplete="new-password"
                />
              </label>
              <button className="auth-submit" type="submit" disabled={authBusy || !resetToken}>
                {authBusy ? 'Updating…' : 'Update password'}
              </button>
              {!resetToken && <p className="auth-note">This reset link is incomplete. Request a new link.</p>}
              <p className="auth-switch">
                <button type="button" onClick={() => { setAuthView('login'); setAuthError(''); setAuthMessage('') }}>
                  Back to login
                </button>
              </p>
            </form>
          )}

        </div>
      </div>
    </>
  ) : null

  // =====================================================
  // PATIENT FEEDBACK
  // =====================================================

  const submitPatientFeedback = async (
    pharmacyName,
    medicineName
  ) => {
    const key =
      `${pharmacyName}|${medicineName}`

    const comment =
      (
        feedbackDrafts[key] ||
        ''
      ).trim()

    if (!comment) return

    setFeedbackState(
      (current) => ({
        ...current,
        [key]: 'sending',
      })
    )

    try {
      const response =
        await fetch(
          `${apiBaseUrl}/api/feedback`,
          {
            method: 'POST',
            headers: {
              'Content-Type':
                'application/json',
            },

            body: JSON.stringify({
              pharmacyName,
              medicineName,
              comment,
            }),
          }
        )

      if (!response.ok) {
        throw new Error(
          'Feedback could not be saved'
        )
      }

      const data =
        await response.json()

      setPatientFeedback(
        (current) =>
          [
            data.feedback,
            ...current,
          ].slice(0, 100)
      )

      setFeedbackState(
        (current) => ({
          ...current,
          [key]: 'sent',
        })
      )

      setFeedbackOpen(
        (current) => ({
          ...current,
          [key]: false,
        })
      )

    } catch {
      setFeedbackState(
        (current) => ({
          ...current,
          [key]: 'failed',
        })
      )
    }
  }

  // =====================================================
  // DEMO ADMIN VIEW — ONLY FOR THE ADMIN EMAIL
  // =====================================================

  if (adminView) {
    if (!isDemoAdmin) {
      return null
    }

    return (
      <main className="dashboard-shell" lang={language}>
        <header className="topbar">
          <a className="brand" href="#top">
            <span className="brand-mark">✚</span>
            <span>
              Medi<span>Track</span>
              <small>ADMIN DEMO VIEW</small>
            </span>
          </a>

          <div className="top-actions">
            <button
              className="sign-in"
              onClick={() => setAdminView(false)}
            >
              ← Patient View
            </button>
            <button className="sign-in" onClick={logoutUser}>
              {t('logout')}
            </button>
          </div>
        </header>

        <section className="dashboard-content">
          <div className="eyebrow muted">ADMIN ONLY</div>
          <h1>Pharmacy Approval Panel</h1>
          <p className="dashboard-intro">
            Sign in as {DEMO_ADMIN_EMAIL} to review registrations.
          </p>

          <div className="pharmacy-access-panel">
            <div className="pharmacy-access-row">
              <div>
                <b>Pending pharmacy registrations</b>
              </div>
              <button
                className="add-batch-button"
                onClick={loadAdminPending}
                disabled={adminLoading}
              >
                {adminLoading ? 'Refreshing…' : 'Refresh'}
              </button>
            </div>

            {adminMessage && (
              <div className="join-message" role="status">
                {adminMessage}
              </div>
            )}

            {pendingPharmacies.length ? (
              <div className="low-stock-list">
                {pendingPharmacies.map((pharmacy) => (
                  <div className="low-stock-row" key={pharmacy._id || pharmacy.id}>
                    <div>
                      <b>{pharmacy.pharmacyName || pharmacy.name}</b>
                      <div>{pharmacy.city || ''} · {pharmacy.licenseNumber || ''}</div>
                      <small>{pharmacy.contactNumber || ''}</small>
                    </div>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        className="add-batch-button"
                        disabled={adminLoading}
                        onClick={() => updatePharmacyApproval(pharmacy._id || pharmacy.id, 'approve')}
                      >Approve</button>
                      <button
                        className="sign-in"
                        disabled={adminLoading}
                        onClick={() => updatePharmacyApproval(pharmacy._id || pharmacy.id, 'reject')}
                      >Reject</button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="alert-clear">
                {adminLoading ? 'Loading…' : 'No pending pharmacy registrations.'}
              </div>
            )}
          </div>

          <div className="pharmacy-access-panel" style={{ marginTop: 20 }}>
            <div className="pharmacy-access-row">
              <div>
                <b>Recent app activity</b>
                <p className="auth-note">Registrations, pharmacy decisions, inventory updates and patient feedback.</p>
              </div>
            </div>
            {adminActivity.length ? (
              <div className="low-stock-list">
                {adminActivity.map((event) => (
                  <div className="low-stock-row" key={event._id}>
                    <div>
                      <b>{describeAdminActivity(event)}</b>
                      <small>{new Date(event.createdAt).toLocaleString()}</small>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="alert-clear">No app activity recorded yet.</div>
            )}
          </div>
        </section>
      </main>
    )
  }

  // =====================================================
  // PHARMACY DASHBOARD
  // =====================================================

  if (pharmacyMode) {
    return (
      <main
        className="dashboard-shell"
        lang={language}
      >

        <header className="topbar">

          <a
            className="brand"
            href="#top"
          >
            <span className="brand-mark">
              ✚
            </span>

            <span>
              Medi<span>Track</span>

              <small>
                {t('pharmacyDashboard')}
              </small>
            </span>
          </a>

          <div className="top-actions">

            <select
              className="language"
              aria-label="Choose language"
              value={language}
              onChange={(event) =>
                setLanguage(
                  event.target.value
                )
              }
            >
              <option value="en">
                English
              </option>

              <option value="kn">
                ಕನ್ನಡ
              </option>
            </select>

            <div className="top-account">

              <span>
                {authUser?.fullName ||
                  authUser?.email ||
                  'Pharmacist'}
              </span>

              <button
                className="sign-in"
                onClick={() =>
                  setPharmacyMode(false)
                }
              >
                ← {t('patientView')}
              </button>

              <button
                className="sign-in"
                onClick={logoutUser}
              >
                {t('logout')}
              </button>

            </div>

          </div>

        </header>

        <section className="dashboard-content">

          <div className="eyebrow muted">
            {t('pharmacyInventory')}
          </div>

          <h1>
            {t('manageListings')}
          </h1>

          <p className="dashboard-intro">
            {t('manageIntro')}
          </p>

          <section className="pharmacy-access-panel">

            <div className="pharmacy-access-row">

              <label>
                Pharmacy demo profile

                <select
                  value={
                    activePharmacy.id
                  }
                  onChange={(event) =>
                    setSelectedPharmacyId(
                      event.target.value
                    )
                  }
                >
                  {pharmacyData.map(
                    (pharmacy) => (
                      <option
                        key={pharmacy.id}
                        value={pharmacy.id}
                      >
                        {pharmacy.name}
                      </option>
                    )
                  )}
                </select>
              </label>

              <button
                className="add-batch-button"
                onClick={() => {
                  setJoinOpen(
                    (open) => !open
                  )
                  setJoinMessage('')
                }}
              >
                {joinOpen
                  ? 'Close'
                  : '+ Add a pharmacy'}
              </button>

            </div>

            <p>
              {t('pendingApproval')} Your
              account is signed in locally for
              this project demo. Inventory
              changes are still stored through
              the MediTrack backend.
            </p>

            {joinMessage && (
              <div
                className="join-message"
                role="status"
              >
                {joinMessage}
              </div>
            )}

            {joinOpen && (
              <form
                className="pharmacy-join-form"
                onSubmit={addPharmacy}
              >

                <label>
                  Pharmacy name

                  <input
                    required
                    value={
                      joinForm.name
                    }
                    onChange={(event) =>
                      setJoinForm(
                        (form) => ({
                          ...form,
                          name:
                            event.target
                              .value,
                        })
                      )
                    }
                    placeholder="e.g. Lakshmi Medicals"
                  />
                </label>

                <label>
                  Area / full address

                  <input
                    required
                    value={
                      joinForm.area
                    }
                    onChange={(event) =>
                      setJoinForm(
                        (form) => ({
                          ...form,
                          area:
                            event.target
                              .value,
                        })
                      )
                    }
                    placeholder="Street, town"
                  />
                </label>

                <label>
                  Contact number

                  <input
                    required
                    type="tel"
                    value={
                      joinForm.phone
                    }
                    onChange={(event) =>
                      setJoinForm(
                        (form) => ({
                          ...form,
                          phone:
                            event.target
                              .value,
                        })
                      )
                    }
                    placeholder="Shop phone"
                  />
                </label>

                <label>
                  Contact person
                  <span>
                    {' '}
                    (optional)
                  </span>

                  <input
                    value={
                      joinForm.contact
                    }
                    onChange={(event) =>
                      setJoinForm(
                        (form) => ({
                          ...form,
                          contact:
                            event.target
                              .value,
                        })
                      )
                    }
                    placeholder="Pharmacist or manager"
                  />
                </label>

                <div className="join-form-actions">

                  <button
                    className="save-button"
                    type="submit"
                  >
                    Add to demo
                  </button>

                  <small>
                    New profile starts with
                    rates hidden and zero
                    stock. The pharmacist
                    enters real details before
                    the patient view is shown.
                  </small>

                </div>

              </form>
            )}

          </section>

          <div className="owner-card">

            <div className="pharmacy-icon">
              ✚
            </div>

            <div>
              <b>
                {activePharmacy.name}
              </b>

              <small>
                {activePharmacy.area} ·{' '}
                {t('demoAccount')}
              </small>
            </div>

            <span
              className={`demo-badge ${
                apiStatus === 'connected'
                  ? 'api-connected'
                  : ''
              }`}
            >
              {apiStatus === 'connected'
                ? t('apiConnected')
                : apiStatus.toUpperCase()}
            </span>

          </div>

          <div className="rate-permission">

            <div>
              <b>
                {t('showRates')}
              </b>

              <small>
                {t('ratePermission')}
              </small>
            </div>

            <label className="permission-switch">

              <input
                type="checkbox"
                checked={
                  activePharmacy.showRates
                }
                onChange={(event) =>
                  updateRatePermission(
                    event.target.checked
                  )
                }
              />

              <span className="switch-track" />

              <span className="permission-state">
                {activePharmacy.showRates
                  ? t('allowed')
                  : t('hidden')}
              </span>

            </label>

          </div>

          <div className="inventory-heading">

            <div>
              <h2>
                {t('medicineCatalogue')}
              </h2>

              <p>
                {t('catalogueIntro')}
              </p>
            </div>

            <span className="updated-label">
              ● Updated{' '}
              {activePharmacy.updated}
            </span>

          </div>

          <div className="inventory-table">

            <div className="table-head">
              <span>
                {t('medicine')}
              </span>

              <span>
                {t('mrp')}
              </span>

              <span>
                {t('sellingPrice')}
              </span>

              <span>
                {t('totalStock')}
              </span>
            </div>

            {activePharmacy.medicines.map(
              (medicine, index) => (
                <div
                  className="inventory-row"
                  key={medicine.name}
                >

                  <div>
                    <b>
                      {medicine.name}
                    </b>

                    <small>
                      {activePharmacy.showRates
                        ? t('ratesAllowed')
                        : t('ratesHidden')}
                    </small>
                  </div>

                  <label>
                    <span className="mobile-label">
                      {t('mrp')}
                    </span>

                    <input
                      aria-label={`${medicine.name} ${t(
                        'mrp'
                      )}`}
                      type="number"
                      min="0"
                      value={
                        medicine.mrp
                      }
                      onChange={(event) =>
                        updateMedicine(
                          activeIndex,
                          index,
                          'mrp',
                          event.target.value
                        )
                      }
                    />
                  </label>

                  <label>
                    <span className="mobile-label">
                      {t('sellingPrice')}
                    </span>

                    <input
                      aria-label={`${medicine.name} ${t(
                        'sellingPrice'
                      )}`}
                      type="number"
                      min="0"
                      value={
                        medicine.price
                      }
                      onChange={(event) =>
                        updateMedicine(
                          activeIndex,
                          index,
                          'price',
                          event.target.value
                        )
                      }
                    />
                  </label>

                  <label className="stock-total">
                    <span className="mobile-label">
                      {t('totalStock')}
                    </span>

                    <input
                      aria-label={`${medicine.name} ${t('totalStock')}`}
                      type="number"
                      min="0"
                      value={sellableStock(
                        medicine,
                        expiryBatches,
                        activePharmacy.id
                      )}
                      readOnly
                    />

                    <small>
                      Stock is calculated automatically from Batch Details.
                    </small>

                  </label>

                </div>
              )
            )}

          </div>

          {/* LOW STOCK */}

          <section className="inventory-alerts">

            <div className="alert-section-heading">

              <div>
                <h2>
                  {t('lowStock')}
                </h2>

                <p>
                  {t(
                    'reorderThreshold'
                  )}
                </p>
              </div>

              <span className="alert-count">
                {lowStockMedicines.length}{' '}
                {t('needsAttention')}
              </span>

            </div>

            {lowStockMedicines.length ? (

              <div className="low-stock-list">

                {lowStockMedicines.map(
                  (medicine) => (
                    <div
                      className="low-stock-row"
                      key={medicine.name}
                    >

                      <b>
                        {medicine.name}
                      </b>

                      <span>
                        {t(
                          'currentAvailable'
                        )}{' '}

                        <strong>
                          {sellableStock(
                            medicine,
                            expiryBatches,
                            activePharmacy.id
                          )}
                        </strong>
                      </span>

                      <label>
                        {t('alertAt')}{' '}

                        <input
                          type="number"
                          min="0"
                          value={
                            medicine.threshold
                          }
                          aria-label={`${medicine.name} ${t(
                            'alertAt'
                          )}`}
                          onChange={(event) =>
                            updateMedicine(
                              activeIndex,
                              activePharmacy.medicines.findIndex(
                                (item) =>
                                  item.name ===
                                  medicine.name
                              ),
                              'threshold',
                              event.target.value
                            )
                          }
                        />

                        {' '}
                        {t('units')}
                      </label>

                    </div>
                  )
                )}

              </div>

            ) : (

              <div className="alert-clear">
                {t(
                  'allAboveThreshold'
                )}
              </div>

            )}

          </section>

          {/* EXPIRY WATCH */}

          <section className="expiry-section">

            <div className="alert-section-heading">

              <div>
                <h2>
                  {t('expiryWatch')}
                </h2>

                <p>
                  {t(
                    'batchDescription'
                  )}
                </p>
              </div>

              <button
                className="add-batch-button"
                onClick={
                  addExpiryBatch
                }
              >
                {t('addBatch')}
              </button>

            </div>

            <div className="expiry-toolbar">

              <span>
                {t('showExpiring')}
              </span>

              <select
                value={
                  expiryFilter
                }
                onChange={(event) =>
                  setExpiryFilter(
                    Number(
                      event.target.value
                    )
                  )
                }
              >
                <option value={90}>
                  90 {t('days')}
                </option>

                <option value={180}>
                  180 {t('days')}
                </option>

                <option value={0}>
                  {t('allDates')}
                </option>
              </select>

              <span className="expiry-help">
                {t(
                  'reminderByBatch'
                )}
              </span>

            </div>

            {visibleExpiryBatches.length ? (

              <div className="expiry-list">

                {visibleExpiryBatches.map(
                  (batch) => {

                    const remaining =
                      batch.expiry
                        ? daysUntil(
                            batch.expiry
                          )
                        : Number.NaN

                    const incomplete =
                      !batch.batch.trim() ||
                      !batch.expiry

                    const reminderDue =
                      !incomplete &&
                      remaining >= 0 &&
                      remaining <=
                        batch.reminderDays

                    const status =
                      incomplete
                        ? t(
                            'incompleteBatch'
                          )
                        : remaining < 0
                          ? `${t(
                              'expired'
                            )} · ${Math.abs(
                              remaining
                            )} ${t(
                              'daysAgo'
                            )}`
                          : reminderDue
                            ? `${t(
                                'reminderActive'
                              )} · ${remaining} ${t(
                                'daysLeft'
                              )}`
                            : `${remaining} ${t(
                                'daysLeft'
                              )}`

                    return (
                      <div
                        className="expiry-row"
                        key={batch.id}
                      >

                        <div className="expiry-medicine">

                          <label>
                            {t('medicine')}

                            <input
                              type="text"
                              value={batch.medicine}
                              placeholder="Medicine name"
                              onChange={(event) =>
                                updateExpiryBatch(
                                  batch.id,
                                  'medicine',
                                  event.target.value
                                )
                              }
                            />
                          </label>

                          <label className="batch-number-field">
                            {t(
                              'batchNumber'
                            )}

                            <input
                              type="text"
                              value={
                                batch.batch
                              }
                              aria-label={`${batch.medicine} ${t(
                                'batchNumber'
                              )}`}
                              onChange={(
                                event
                              ) =>
                                updateExpiryBatch(
                                  batch.id,
                                  'batch',
                                  event.target
                                    .value
                                )
                              }
                            />
                          </label>

                        </div>

                        <label>
                          {t('mfgDate')}

                          <input
                            type="date"
                            value={batch.mfg || ''}
                            onChange={(event) =>
                              updateExpiryBatch(
                                batch.id,
                                'mfg',
                                event.target.value
                              )
                            }
                          />
                        </label>

                        <label>
                          {t('batchMrp')}

                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={batch.mrp ?? 0}
                            onChange={(event) =>
                              updateExpiryBatch(
                                batch.id,
                                'mrp',
                                event.target.value
                              )
                            }
                          />
                        </label>

                        <label>
                          {t('batchSellingPrice')}

                          <input
                            type="number"
                            min="0"
                            step="0.01"
                            value={batch.sellingPrice ?? 0}
                            onChange={(event) =>
                              updateExpiryBatch(
                                batch.id,
                                'sellingPrice',
                                event.target.value
                              )
                            }
                          />
                        </label>

                        <label className="expiry-date-field">
                          {t(
                            'expiryDate'
                          )}

                          <input
                            type="date"
                            value={
                              batch.expiry
                            }
                            onChange={(
                              event
                            ) =>
                              updateExpiryBatch(
                                batch.id,
                                'expiry',
                                event.target
                                  .value
                              )
                            }
                          />
                        </label>

                        <label className="expiry-quantity-field">
                          {t(
                            'batchQuantity'
                          )}

                          <input
                            type="number"
                            min="0"
                            value={
                              batchQtyDrafts[
                                batch.id
                              ] ??
                              batch.quantity
                            }
                            onChange={(
                              event
                            ) =>
                              setBatchQtyDrafts(
                                (current) => ({
                                  ...current,
                                  [batch.id]:
                                    event.target
                                      .value,
                                })
                              )
                            }
                            onBlur={(
                              event
                            ) => {
                              updateExpiryBatch(
                                batch.id,
                                'quantity',
                                event.target
                                  .value
                              )

                              setBatchQtyDrafts(
                                (current) => {
                                  const next = {
                                    ...current,
                                  }

                                  delete next[
                                    batch.id
                                  ]

                                  return next
                                }
                              )
                            }}
                            onKeyDown={(
                              event
                            ) => {
                              if (
                                event.key ===
                                'Enter'
                              ) {
                                event.currentTarget.blur()
                              }
                            }}
                          />
                        </label>

                        <label className="reminder-field">
                          {t(
                            'remindBefore'
                          )}

                          <select
                            value={
                              batch.reminderDays
                            }
                            onChange={(
                              event
                            ) =>
                              updateBatchReminder(
                                batch.id,
                                event.target
                                  .value
                              )
                            }
                          >
                            <option value={90}>
                              90 {t('days')}
                            </option>

                            <option value={180}>
                              180 {t('days')}
                            </option>
                          </select>
                        </label>

                        <span
                          className={`expiry-status ${
                            incomplete
                              ? 'expiry-incomplete'
                              : remaining < 0
                                ? 'expiry-expired'
                                : reminderDue
                                  ? 'expiry-due'
                                  : ''
                          }`}
                        >
                          {status}
                        </span>

                      </div>
                    )
                  }
                )}

              </div>

            ) : (

              <div className="alert-clear">
                {t('noBatches')}
              </div>

            )}

            <p className="expiry-safety-note">
              {t(
                'expiredExcluded'
              )}
            </p>

          </section>

          {/* STOCK MOVEMENT */}

          <section className="movement-panel">

            <div className="movement-heading">

              <div>
                <h2>
                  {t(
                    'stockMovementToday'
                  )}
                </h2>

                <p>
                  {t(
                    'movementIntro'
                  )}
                </p>
              </div>

              <div className="movement-totals">

                <span>
                  {t('stockIn')}{' '}
                  <b>
                    +{todayStockIn}
                  </b>
                </span>

                <span>
                  {t('stockOut')}{' '}
                  <b>
                    −{todayStockOut}
                  </b>
                </span>

              </div>

            </div>

            {stockMovements.filter(
              (movement) =>
                movement.pharmacyId ===
                activePharmacy.id
            ).length ? (

              <div className="movement-list">

                {stockMovements
                  .filter(
                    (movement) =>
                      movement.pharmacyId ===
                      activePharmacy.id
                  )
                  .map(
                    (movement, index) => (
                      <div
                        className="movement-item"
                        key={`${movement.medicine}-${movement.time}-${index}`}
                      >

                        <span
                          className={
                            movement.direction ===
                            'Stock in'
                              ? 'movement-plus'
                              : 'movement-minus'
                          }
                        >
                          {movement.direction ===
                          'Stock in'
                            ? '+'
                            : '−'}
                        </span>

                        <b>
                          {movement.medicine}
                        </b>

                        <span>
                          {movement.direction ===
                          'Stock in'
                            ? t('stockIn')
                            : t('stockOut')}{' '}

                          {movement.quantity}

                          {movement.batch
                            ? ` · ${t(
                                'batchNumber'
                              )} ${
                                movement.batch
                              }`
                            : ''}
                        </span>

                        <small>
                          {movement.date ===
                          today
                            ? `${t(
                                'today'
                              )} · `
                            : `${
                                movement.date ||
                                ''
                              } · `}

                          {movement.time}
                        </small>

                      </div>
                    )
                  )}

              </div>

            ) : (

              <div className="movement-empty">
                {t(
                  'noMovements'
                )}
              </div>

            )}

            <p className="expiry-safety-note">
              {t('newDelivery')}
            </p>

          </section>

          {/* FEEDBACK */}

          <section className="feedback-panel">

            <div className="alert-section-heading">

              <div>
                <h2>
                  {t(
                    'recentFeedback'
                  )}
                </h2>
              </div>

            </div>

            {patientFeedback.length ? (

              <div className="feedback-dashboard-list">

                {patientFeedback
                  .slice(0, 8)
                  .map((feedback) => (
                    <article
                      key={feedback.id}
                    >

                      <b>
                        {
                          feedback.medicineName
                        }
                      </b>

                      <small>
                        {
                          feedback.pharmacyName
                        }{' '}
                        ·{' '}
                        {new Date(
                          feedback.createdAt
                        ).toLocaleDateString()}
                      </small>

                      <p>
                        {
                          feedback.comment
                        }
                      </p>

                    </article>
                  ))}

              </div>

            ) : (

              <div className="movement-empty">
                {t(
                  'feedbackEmpty'
                )}
              </div>

            )}

          </section>

          <div className="dashboard-actions">

            <p>
              {t('ratesConfirm')}
            </p>

            <button
              className="save-button"
              onClick={saveInventory}
              disabled={saving}
            >
              {saving
                ? t('saving')
                : t('saveUpdates')}
            </button>

          </div>

          {saved && (
            <div
              className="saved-message"
              role="status"
            >
              {t('savedMessage')}
            </div>
          )}

          {apiStatus ===
            'offline' && (
            <div
              className="api-warning"
              role="status"
            >
              {t(
                'offlineMessage'
              )}
            </div>
          )}

          <div className="dashboard-note">

            <b>
              {t(
                'controlsRates'
              )}
            </b>

            <span>
              {t(
                'controlsRatesText'
              )}
            </span>

          </div>

        </section>

        {authModal}

      </main>
    )
  }

  // =====================================================
  // PATIENT VIEW
  // =====================================================

  return (
    <main
      className="app-shell"
      lang={language}
    >

      <header className="topbar">

        <a
          className="brand"
          href="#top"
          aria-label="MediTrack home"
        >
          <span className="brand-mark">
            ✚
          </span>

          <span>
            Medi<span>Track</span>

            <small>
              {t('tagline')}
            </small>
          </span>
        </a>

        <nav>
          <a
            className="nav-active"
            href="#search"
          >
            {t('findMedicine')}
          </a>

          <a href="#how">
            {t('howWorks')}
          </a>
        </nav>

        <div className="top-actions">

          <select
            className="language"
            aria-label="Choose language"
            value={language}
            onChange={(event) =>
              setLanguage(
                event.target.value
              )
            }
          >
            <option value="en">
              English
            </option>

            <option value="kn">
              ಕನ್ನಡ
            </option>
          </select>

          <button
            className="sign-in"
            onClick={() => {
              if (
                authUser?.role ===
                'pharmacist'
              ) {
                setPharmacyMode(true)
              } else {
                openAuth(
                  'login',
                  'pharmacist'
                )
              }
            }}
          >
            {authUser?.role ===
            'pharmacist'
              ? `${authUser.fullName || t(
                  'pharmacySignIn'
                )}`
              : t(
                  'pharmacySignIn'
                )}
          </button>

          {isDemoAdmin && (
            <button
              className="sign-in"
              onClick={() => {
                setAdminView(true)
                loadAdminPending()
              }}
            >
              ⚙ Admin Demo
            </button>
          )}

        </div>

      </header>

      <section
        className="hero"
        id="top"
      >

        <div className="hero-copy">

          <div className="eyebrow">

            <span className="live-dot" />

            {t(
              'localAvailability'
            )}

          </div>

          <h1>
            {t('findTitle')}
            <br />
            <em>
              {t('findNearby')}
            </em>
          </h1>

          <p>
            {t(
              'patientIntro'
            )}
          </p>

          <div
            className="search-box"
            id="search"
          >

            <span className="search-icon">
              ⌕
            </span>

            <input
              value={query}
              onChange={(event) =>
                setQuery(
                  event.target.value
                )
              }
              placeholder={t(
                'searchPlaceholder'
              )}
              aria-label={t(
                'findMedicine'
              )}
            />

            <span className="search-hint">
              ⌘ K
            </span>

          </div>

          <div className="quick-search">

            <span>
              {t('tryLabel')}
            </span>

            {[
              'Paracetamol',
              'Cetirizine',
              'ORS sachet',
            ].map((item) => (
              <button
                key={item}
                onClick={() =>
                  setQuery(item)
                }
              >
                {item}
              </button>
            ))}

          </div>

        </div>

        <div
          className="hero-art"
          aria-hidden="true"
        >

          <div className="sun-disc" />

          <div className="cross-card">
            <span>✚</span>
            <small>
              CARE, CLOSE BY
            </small>
          </div>

          <div className="pill pill-one" />
          <div className="pill pill-two" />

          <div className="art-caption">

            <span className="pin">
              ●
            </span>

            <div>
              <b>
                Chintamani,
                Karnataka
              </b>

              <small>
                3 participating
                pharmacies
              </small>
            </div>

          </div>

          <div className="art-spark">
            ✳
          </div>

        </div>

      </section>

      <section className="results-section">

        <div className="section-heading">

          <div>

            <div className="eyebrow muted">
              {t('nearYou')}
            </div>

            <h2>
              {query
                ? `${t(
                    'resultsFor'
                  )} “${query}”`
                : t('popular')}
            </h2>

          </div>

          <button className="filter-button">
            ⌖{' '}
            <span>
              Chintamani
            </span>
            ⌄
          </button>

        </div>

        <div className="results-meta">

          <span>
            {results.reduce(
              (total, pharmacy) =>
                total +
                pharmacy.matches
                  .length,
              0
            )}{' '}
            {t('listings')}{' '}
            {results.length}{' '}
            {t('pharmacies')}
          </span>

          <span className="reported-note">
            ⓘ{' '}
            {t('reported')}
          </span>

        </div>

        {results.length ? (

          <div className="pharmacy-list">

            {results.map(
              (pharmacy) => (

                <article
                  className="pharmacy-card"
                  key={pharmacy.name}
                >

                  <div className="pharmacy-icon">
                    ✚
                  </div>

                  <div className="pharmacy-main">

                    <div className="pharmacy-title">

                      <div>
                        <h3>
                          {
                            pharmacy.name
                          }
                        </h3>

                        <p>
                          {
                            pharmacy.area
                          }{' '}
                          <span>
                            ·
                          </span>{' '}
                          {
                            pharmacy.distance
                          }
                        </p>
                      </div>

                      <span className="open-label">
                        <i />{' '}
                        {t(
                          'openToday'
                        )}
                      </span>

                    </div>

                    <div className="medicine-lines">

                      {pharmacy.matches.map(
                        (medicine) => {

                          const feedbackKey =
                            `${pharmacy.name}|${medicine.name}`

                          return (
                            <div
                              className="medicine-line"
                              key={
                                medicine.name
                              }
                            >

                              <div>

                                <b>
                                  {
                                    medicine.name
                                  }
                                </b>

                                <small>
                                  {t(
                                    'updated'
                                  )}{' '}
                                  {formatUpdated(
                                    pharmacy.updated
                                  )}
                                </small>

                                <div className="visit-feedback">

                                  {feedbackState[
                                    feedbackKey
                                  ] ===
                                  'sent' ? (

                                    <small
                                      role="status"
                                    >
                                      {t(
                                        'feedbackThanks'
                                      )}
                                    </small>

                                  ) : (

                                    <>
                                      <button
                                        className="feedback-link"
                                        onClick={() =>
                                          setFeedbackOpen(
                                            (
                                              current
                                            ) => ({
                                              ...current,
                                              [feedbackKey]:
                                                !current[
                                                  feedbackKey
                                                ],
                                            })
                                          )
                                        }
                                      >
                                        {t(
                                          'shareFeedback'
                                        )}
                                      </button>

                                      {feedbackOpen[
                                        feedbackKey
                                      ] && (

                                        <div className="feedback-form">

                                          <textarea
                                            maxLength="300"
                                            value={
                                              feedbackDrafts[
                                                feedbackKey
                                              ] ||
                                              ''
                                            }
                                            placeholder={t(
                                              'feedbackPlaceholder'
                                            )}
                                            aria-label={t(
                                              'feedbackPlaceholder'
                                            )}
                                            onChange={(
                                              event
                                            ) =>
                                              setFeedbackDrafts(
                                                (
                                                  current
                                                ) => ({
                                                  ...current,
                                                  [feedbackKey]:
                                                    event
                                                      .target
                                                      .value,
                                                })
                                              )
                                            }
                                          />

                                          <div>

                                            <button
                                              disabled={
                                                feedbackState[
                                                  feedbackKey
                                                ] ===
                                                  'sending' ||
                                                !(
                                                  feedbackDrafts[
                                                    feedbackKey
                                                  ] ||
                                                  ''
                                                ).trim()
                                              }
                                              onClick={() =>
                                                submitPatientFeedback(
                                                  pharmacy.name,
                                                  medicine.name
                                                )
                                              }
                                            >
                                              {feedbackState[
                                                feedbackKey
                                              ] ===
                                              'sending'
                                                ? t(
                                                    'feedbackSending'
                                                  )
                                                : t(
                                                    'sendFeedback'
                                                  )}
                                            </button>

                                            <button
                                              className="feedback-cancel"
                                              onClick={() =>
                                                setFeedbackOpen(
                                                  (
                                                    current
                                                  ) => ({
                                                    ...current,
                                                    [feedbackKey]:
                                                      false,
                                                  })
                                                )
                                              }
                                            >
                                              {t(
                                                'cancel'
                                              )}
                                            </button>

                                            {feedbackState[
                                              feedbackKey
                                            ] ===
                                              'failed' && (
                                              <small
                                                role="status"
                                              >
                                                {t(
                                                  'feedbackFailed'
                                                )}
                                              </small>
                                            )}

                                          </div>

                                        </div>

                                      )}

                                    </>

                                  )}

                                </div>

                              </div>

                              <div className="patient-medicine-info">

                                <span
                                  className={`availability ${
                                    medicine.displayStock >
                                    10
                                      ? 'available'
                                      : medicine.displayStock >
                                          0
                                        ? 'limited'
                                        : 'unavailable'
                                  }`}
                                >
                                  <i />

                                  {medicine.displayStock >
                                  10
                                    ? t(
                                        'available'
                                      )
                                    : medicine.displayStock >
                                        0
                                      ? t(
                                          'limited'
                                        )
                                      : t(
                                          'unavailable'
                                        )}
                                </span>

                                {pharmacy.showRates && (
                                  <span className="public-rates">

                                    <span>
                                      {t(
                                        'price'
                                      )}{' '}
                                      <b>
                                        ₹
                                        {
                                          medicine.price
                                        }
                                      </b>
                                    </span>

                                    <small>
                                      MRP ₹
                                      {
                                        medicine.mrp
                                      }
                                    </small>

                                  </span>
                                )}

                              </div>

                            </div>
                          )
                        }
                      )}

                    </div>

                    <a
                      className="call-button"
                      target="_blank"
                      rel="noreferrer"
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        `${pharmacy.name}, ${pharmacy.area}, Chintamani`
                      )}`}
                    >
                      ⌖{' '}
                      <span>
                        {t(
                          'visitPharmacy'
                        )}
                      </span>
                    </a>

                  </div>

                </article>

              )
            )}

          </div>

        ) : (

          <div className="empty-state">

            <span>⌕</span>

            <h3>
              {t(
                'noResults'
              )}
            </h3>

            <p>
              {t(
                'tryAnother'
              )}
            </p>

            <button
              onClick={() =>
                setQuery('')
              }
            >
              {t(
                'showPopular'
              )}
            </button>

          </div>

        )}

        <p className="demo-disclaimer">
          {t(
            'sampleData'
          )}
        </p>

      </section>

      <section
        className="how-section"
        id="how"
      >

        <div>

          <div className="eyebrow muted">
            {t(
              'simpleDirect'
            )}
          </div>

          <h2>
            {t(
              'journeyTitle'
            )}
          </h2>

        </div>

        <div className="steps">

          <div>
            <span>01</span>
            <b>
              {t(
                'searchStep'
              )}
            </b>
            <small>
              {t(
                'searchStepText'
              )}
            </small>
          </div>

          <div>
            <span>02</span>
            <b>
              {t(
                'compareStep'
              )}
            </b>
            <small>
              {t(
                'compareStepText'
              )}
            </small>
          </div>

          <div>
            <span>03</span>
            <b>
              {t(
                'visitStep'
              )}
            </b>
            <small>
              {t(
                'visitStepText'
              )}
            </small>
          </div>

        </div>

      </section>

      <footer>

        <a
          className="brand footer-brand"
          href="#top"
        >
          <span className="brand-mark">
            ✚
          </span>

          <span>
            Medi<span>Track</span>
          </span>
        </a>

        <span>
          Better access to medicine begins
          with better access to information.
        </span>

        <span className="footer-boundary">
          {t('noOrders')}
        </span>

      </footer>

      {authModal}

    </main>
  )
}

export default App
