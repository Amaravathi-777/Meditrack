import http from 'node:http'
import { randomUUID, createHash } from 'node:crypto'
import { MongoClient } from 'mongodb'

const PORT = Number(process.env.PORT || 3000)

const MONGODB_URI =
  process.env.MONGODB_URI ||
  process.env.MONGO_URI ||
  'mongodb://127.0.0.1:27017'

const DB_NAME = process.env.MONGODB_DB || process.env.DB_NAME || 'meditrack'

// --------------------------------------------------
// CORS
// --------------------------------------------------

const allowedOrigins = new Set()

if (process.env.FRONTEND_ORIGINS) {
  process.env.FRONTEND_ORIGINS
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
    .forEach((origin) => allowedOrigins.add(origin))
}

function isAllowedOrigin(origin) {
  if (!origin) return true

  if (allowedOrigins.has(origin)) {
    return true
  }

  // Allow Vite development server on any localhost port.
  // Example: 5173, 5174, 5175, 5179, etc.
  return /^https?:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)
}

// --------------------------------------------------
// MongoDB
// --------------------------------------------------

const mongoClient = new MongoClient(MONGODB_URI)

let db
let users
let pharmacies
let inventory
let feedback

// --------------------------------------------------
// Initial inventory
// --------------------------------------------------

const initialInventory = {
  pharmacyData: [
    {
      id: 'sri-lakshmi-medicals',
      name: 'Sri Lakshmi Medicals',
      area: 'Chintamani',
      phone: '9876543210',
      contact: '9876543210',
      medicines: [
        {
          name: 'Paracetamol',
          strength: '500 mg',
          form: 'Tablet',
          price: 20,
          stock: 25,
          status: 'Available',
          updated: 'Just now',
        },
        {
          name: 'Azithromycin',
          strength: '500 mg',
          form: 'Tablet',
          price: 85,
          stock: 12,
          status: 'Available',
          updated: 'Just now',
        },
      ],
    },
    {
      id: 'healthplus-pharmacy',
      name: 'HealthPlus Pharmacy',
      area: 'Chintamani',
      phone: '9876543211',
      contact: '9876543211',
      medicines: [
        {
          name: 'Paracetamol',
          strength: '500 mg',
          form: 'Tablet',
          price: 18,
          stock: 40,
          status: 'Available',
          updated: '10 min ago',
        },
        {
          name: 'Cetirizine',
          strength: '10 mg',
          form: 'Tablet',
          price: 35,
          stock: 18,
          status: 'Available',
          updated: '15 min ago',
        },
      ],
    },
    {
      id: 'city-care-medicals',
      name: 'City Care Medicals',
      area: 'Chintamani',
      phone: '9876543213',
      contact: '9876543213',
      medicines: [
        {
          name: 'Paracetamol',
          strength: '650 mg',
          form: 'Tablet',
          price: 25,
          stock: 8,
          status: 'Low Stock',
          updated: '20 min ago',
        },
      ],
    },
  ],

  expiryBatches: [
    {
      id: 'batch-001',
      pharmacyId: 'sri-lakshmi-medicals',
      medicineName: 'Paracetamol',
      batchNumber: 'PCM-A001',
      quantity: 25,
      expiryDate: '2027-06-30',
      price: 20,
    },
    {
      id: 'batch-002',
      pharmacyId: 'healthplus-pharmacy',
      medicineName: 'Cetirizine',
      batchNumber: 'CET-B001',
      quantity: 18,
      expiryDate: '2027-03-31',
      price: 35,
    },
  ],

  stockMovements: [],

  patientFeedback: [],
}

// --------------------------------------------------
// Utility functions
// --------------------------------------------------

function hashPassword(password) {
  return createHash('sha256').update(password).digest('hex')
}

function jsonResponse(res, statusCode, data, origin) {
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Credentials': 'true',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods':
      'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Vary': 'Origin',
  }

  if (isAllowedOrigin(origin)) {
    headers['Access-Control-Allow-Origin'] = origin || '*'
  }

  res.writeHead(statusCode, headers)
  res.end(JSON.stringify(data))
}

function textResponse(res, statusCode, message, origin) {
  jsonResponse(res, statusCode, { message }, origin)
}

function getOrigin(req) {
  return req.headers.origin || ''
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = ''

    req.on('data', (chunk) => {
      body += chunk

      if (body.length > 5 * 1024 * 1024) {
        reject(new Error('Request body is too large'))
        req.destroy()
      }
    })

    req.on('end', () => {
      if (!body.trim()) {
        resolve({})
        return
      }

      try {
        resolve(JSON.parse(body))
      } catch {
        reject(new Error('Invalid JSON body'))
      }
    })

    req.on('error', reject)
  })
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

function normalizeMobile(mobile) {
  return String(mobile || '').replace(/\D/g, '')
}

function cleanString(value) {
  return String(value || '').trim()
}

// --------------------------------------------------
// Response helpers
// --------------------------------------------------

function makeUserResponse(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    mobile: user.mobile,
    role: user.role,
    createdAt: user.createdAt,
  }
}

function makePharmacyResponse(pharmacy) {
  return {
    id: pharmacy._id,
    pharmacistId: pharmacy.pharmacistId,
    pharmacyName: pharmacy.pharmacyName,
    licenseNumber: pharmacy.licenseNumber,
    address: pharmacy.address,
    city: pharmacy.city,
    pincode: pharmacy.pincode,
    contactNumber: pharmacy.contactNumber,
    licenseDocument: pharmacy.licenseDocument || '',
    status: pharmacy.status,
    createdAt: pharmacy.createdAt,
    reviewedAt: pharmacy.reviewedAt || null,
  }
}

// --------------------------------------------------
// USER REGISTRATION
// --------------------------------------------------

async function registerUser(body) {
  const fullName = cleanString(body.fullName)
  const email = normalizeEmail(body.email)
  const mobile = normalizeMobile(body.mobile)
  const password = String(body.password || '')
  const confirmPassword = String(body.confirmPassword || '')

  const role =
    body.role === 'pharmacist'
      ? 'pharmacist'
      : 'patient'

  if (!fullName || !email || !mobile || !password) {
    return {
      status: 400,
      data: {
        message: 'Please fill all required fields.',
      },
    }
  }

  if (password.length < 6) {
    return {
      status: 400,
      data: {
        message:
          'Password must contain at least 6 characters.',
      },
    }
  }

  if (password !== confirmPassword) {
    return {
      status: 400,
      data: {
        message: 'Passwords do not match.',
      },
    }
  }

  const existingEmail = await users.findOne({ email })

  if (existingEmail) {
    return {
      status: 409,
      data: {
        message:
          'An account with this email already exists.',
      },
    }
  }

  const existingMobile = await users.findOne({ mobile })

  if (existingMobile) {
    return {
      status: 409,
      data: {
        message:
          'An account with this mobile number already exists.',
      },
    }
  }

  const user = {
    _id: randomUUID(),
    fullName,
    email,
    mobile,
    passwordHash: hashPassword(password),
    role,
    createdAt: new Date().toISOString(),
  }

  await users.insertOne(user)

  return {
    status: 201,
    data: {
      message:
        role === 'pharmacist'
          ? 'Pharmacist account created successfully.'
          : 'Patient account created successfully.',
      user: makeUserResponse(user),
    },
  }
}

// --------------------------------------------------
// LOGIN
// --------------------------------------------------

async function loginUser(body) {
  const emailOrMobile = cleanString(body.emailOrMobile)
  const password = String(body.password || '')

  if (!emailOrMobile || !password) {
    return {
      status: 400,
      data: {
        message:
          'Email/mobile and password are required.',
      },
    }
  }

  const normalizedEmail = normalizeEmail(emailOrMobile)
  const normalizedMobile = normalizeMobile(emailOrMobile)

  const user = await users.findOne({
    $or: [
      { email: normalizedEmail },
      { mobile: normalizedMobile },
    ],
  })

  if (!user) {
    return {
      status: 401,
      data: {
        message:
          'Invalid email/mobile or password.',
      },
    }
  }

  const passwordHash = hashPassword(password)

  if (user.passwordHash !== passwordHash) {
    return {
      status: 401,
      data: {
        message:
          'Invalid email/mobile or password.',
      },
    }
  }

  let pharmacy = null

  if (user.role === 'pharmacist') {
    pharmacy = await pharmacies.findOne({
      pharmacistId: user._id,
    })

    if (pharmacy && pharmacy.status !== 'approved') {
      return {
        status: 403,
        data: {
          message:
            pharmacy.status === 'pending'
              ? 'Your pharmacy registration is waiting for admin approval.'
              : 'Your pharmacy registration was rejected.',
          user: makeUserResponse(user),
          pharmacy: makePharmacyResponse(pharmacy),
        },
      }
    }
  }

  return {
    status: 200,
    data: {
      message: 'Login successful.',
      user: makeUserResponse(user),
      pharmacy: pharmacy
        ? makePharmacyResponse(pharmacy)
        : null,
    },
  }
}

// --------------------------------------------------
// PHARMACY REGISTRATION
// --------------------------------------------------

async function registerPharmacy(body) {
  const pharmacistId = cleanString(body.pharmacistId)
  const pharmacyName = cleanString(body.pharmacyName)
  const licenseNumber = cleanString(body.licenseNumber)
  const address = cleanString(body.address)
  const city = cleanString(body.city)
  const pincode = cleanString(body.pincode)
  const contactNumber = normalizeMobile(
    body.contactNumber
  )
  const licenseDocument = cleanString(
    body.licenseDocument
  )

  if (
    !pharmacistId ||
    !pharmacyName ||
    !licenseNumber ||
    !address ||
    !city ||
    !pincode ||
    !contactNumber
  ) {
    return {
      status: 400,
      data: {
        message:
          'Please fill all required pharmacy registration fields.',
      },
    }
  }

  const pharmacist = await users.findOne({
    _id: pharmacistId,
    role: 'pharmacist',
  })

  if (!pharmacist) {
    return {
      status: 404,
      data: {
        message: 'Pharmacist account not found.',
      },
    }
  }

  const existingPharmacy = await pharmacies.findOne({
    pharmacistId,
  })

  if (existingPharmacy) {
    return {
      status: 409,
      data: {
        message:
          'A pharmacy registration already exists for this account.',
        pharmacy:
          makePharmacyResponse(existingPharmacy),
      },
    }
  }

  const existingLicense = await pharmacies.findOne({
    licenseNumber,
  })

  if (existingLicense) {
    return {
      status: 409,
      data: {
        message:
          'This pharmacy license/registration number is already registered.',
      },
    }
  }

  const pharmacy = {
    _id: randomUUID(),
    pharmacistId,
    pharmacyName,
    licenseNumber,
    address,
    city,
    pincode,
    contactNumber,
    licenseDocument,
    status: 'pending',
    createdAt: new Date().toISOString(),
  }

  await pharmacies.insertOne(pharmacy)

  return {
    status: 201,
    data: {
      message:
        'Pharmacy registration submitted successfully. Waiting for admin approval.',
      pharmacy: makePharmacyResponse(pharmacy),
    },
  }
}

// --------------------------------------------------
// INVENTORY
// --------------------------------------------------

async function getInventory() {
  const document = await inventory.findOne({
    type: 'main',
  })

  if (!document) {
    const newDocument = {
      type: 'main',
      ...initialInventory,
      updatedAt: new Date().toISOString(),
    }

    await inventory.insertOne(newDocument)

    return {
      pharmacyData: newDocument.pharmacyData,
      expiryBatches: newDocument.expiryBatches,
      stockMovements: newDocument.stockMovements,
      patientFeedback: newDocument.patientFeedback,
    }
  }

  return {
    pharmacyData: document.pharmacyData || [],
    expiryBatches: document.expiryBatches || [],
    stockMovements: document.stockMovements || [],
    patientFeedback: document.patientFeedback || [],
  }
}

async function updateInventory(body) {
  const current = await getInventory()

  const updated = {
    pharmacyData: Array.isArray(body.pharmacyData)
      ? body.pharmacyData
      : current.pharmacyData,

    expiryBatches: Array.isArray(body.expiryBatches)
      ? body.expiryBatches
      : current.expiryBatches,

    stockMovements: Array.isArray(body.stockMovements)
      ? body.stockMovements
      : current.stockMovements,

    patientFeedback: Array.isArray(
      body.patientFeedback
    )
      ? body.patientFeedback
      : current.patientFeedback,
  }

  await inventory.updateOne(
    { type: 'main' },
    {
      $set: {
        ...updated,
        updatedAt: new Date().toISOString(),
      },
    },
    {
      upsert: true,
    }
  )

  return updated
}

// --------------------------------------------------
// FEEDBACK
// --------------------------------------------------

async function saveFeedback(body) {
  const pharmacyName = cleanString(
    body.pharmacyName
  )
  const medicineName = cleanString(
    body.medicineName
  )
  const comment = cleanString(body.comment)

  if (
    !pharmacyName ||
    !medicineName ||
    !comment
  ) {
    return {
      status: 400,
      data: {
        message:
          'Pharmacy, medicine and feedback are required.',
      },
    }
  }

  const item = {
    id: randomUUID(),
    pharmacyName,
    medicineName,
    comment,
    createdAt: new Date().toISOString(),
  }

  await feedback.insertOne(item)

  const current = await getInventory()

  await inventory.updateOne(
    { type: 'main' },
    {
      $set: {
        patientFeedback: [
          item,
          ...(current.patientFeedback || []),
        ].slice(0, 100),

        updatedAt: new Date().toISOString(),
      },
    },
    {
      upsert: true,
    }
  )

  return {
    status: 201,
    data: {
      message: 'Feedback saved successfully.',
      feedback: item,
    },
  }
}

// --------------------------------------------------
// REQUEST HANDLER
// --------------------------------------------------

async function handleRequest(req, res) {
  const origin = getOrigin(req)

  // CORS preflight
  if (req.method === 'OPTIONS') {
    const headers = {
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Headers':
        'Content-Type, Authorization',
      'Access-Control-Allow-Methods':
        'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'Vary': 'Origin',
    }

    if (isAllowedOrigin(origin)) {
      headers['Access-Control-Allow-Origin'] =
        origin || '*'
    }

    res.writeHead(204, headers)
    res.end()
    return
  }

  const url = new URL(
    req.url,
    `http://${req.headers.host}`
  )

  const pathname = url.pathname

  try {
    // ------------------------------------------------
    // HEALTH
    // ------------------------------------------------

    if (
      req.method === 'GET' &&
      pathname === '/api/health'
    ) {
      return jsonResponse(
        res,
        200,
        {
          ok: true,
          service: 'MediTrack API',
          database: 'MongoDB connected',
        },
        origin
      )
    }

    // ------------------------------------------------
    // INVENTORY
    // ------------------------------------------------

    if (
      req.method === 'GET' &&
      pathname === '/api/inventory'
    ) {
      const data = await getInventory()

      return jsonResponse(
        res,
        200,
        data,
        origin
      )
    }

    if (
      req.method === 'PUT' &&
      pathname === '/api/inventory'
    ) {
      const body = await parseJsonBody(req)

      const data = await updateInventory(body)

      return jsonResponse(
        res,
        200,
        {
          message:
            'Inventory updated successfully.',
          ...data,
        },
        origin
      )
    }

    // ------------------------------------------------
    // FEEDBACK
    // ------------------------------------------------

    if (
      req.method === 'POST' &&
      pathname === '/api/feedback'
    ) {
      const body = await parseJsonBody(req)

      const result = await saveFeedback(body)

      return jsonResponse(
        res,
        result.status,
        result.data,
        origin
      )
    }

    // ------------------------------------------------
    // USER REGISTRATION
    // ------------------------------------------------

    if (
      req.method === 'POST' &&
      pathname === '/api/auth/register'
    ) {
      const body = await parseJsonBody(req)

      const result = await registerUser(body)

      return jsonResponse(
        res,
        result.status,
        result.data,
        origin
      )
    }

    // ------------------------------------------------
    // LOGIN
    // ------------------------------------------------

    if (
      req.method === 'POST' &&
      pathname === '/api/auth/login'
    ) {
      const body = await parseJsonBody(req)

      const result = await loginUser(body)

      return jsonResponse(
        res,
        result.status,
        result.data,
        origin
      )
    }

    // ------------------------------------------------
    // PHARMACY REGISTRATION
    // ------------------------------------------------

    if (
      req.method === 'POST' &&
      pathname === '/api/pharmacies/register'
    ) {
      const body = await parseJsonBody(req)

      const result =
        await registerPharmacy(body)

      return jsonResponse(
        res,
        result.status,
        result.data,
        origin
      )
    }

    // ------------------------------------------------
    // APPROVED PHARMACIES
    // ------------------------------------------------

    if (
      req.method === 'GET' &&
      pathname === '/api/pharmacies'
    ) {
      const approvedPharmacies =
        await pharmacies
          .find({ status: 'approved' })
          .sort({ createdAt: -1 })
          .toArray()

      return jsonResponse(
        res,
        200,
        {
          pharmacies:
            approvedPharmacies.map(
              makePharmacyResponse
            ),
        },
        origin
      )
    }

    // ------------------------------------------------
    // ADMIN - PENDING PHARMACIES
    // ------------------------------------------------

    if (
      req.method === 'GET' &&
      pathname ===
        '/api/admin/pharmacies/pending'
    ) {
      const pending =
        await pharmacies
          .find({ status: 'pending' })
          .sort({ createdAt: -1 })
          .toArray()

      return jsonResponse(
        res,
        200,
        {
          pharmacies:
            pending.map(
              makePharmacyResponse
            ),
        },
        origin
      )
    }

    // ------------------------------------------------
    // ADMIN - APPROVE / REJECT
    // ------------------------------------------------

    const approvalMatch =
      pathname.match(
        /^\/api\/admin\/pharmacies\/([^/]+)\/(approve|reject)$/
      )

    if (
      req.method === 'PATCH' &&
      approvalMatch
    ) {
      const pharmacyId =
        approvalMatch[1]

      const action =
        approvalMatch[2]

      const status =
        action === 'approve'
          ? 'approved'
          : 'rejected'

      const result =
        await pharmacies.findOneAndUpdate(
          { _id: pharmacyId },
          {
            $set: {
              status,
              reviewedAt:
                new Date().toISOString(),
            },
          },
          {
            returnDocument: 'after',
          }
        )

      if (!result) {
        return jsonResponse(
          res,
          404,
          {
            message:
              'Pharmacy not found.',
          },
          origin
        )
      }

      return jsonResponse(
        res,
        200,
        {
          message:
            status === 'approved'
              ? 'Pharmacy approved successfully.'
              : 'Pharmacy rejected successfully.',

          pharmacy:
            makePharmacyResponse(result),
        },
        origin
      )
    }

    // ------------------------------------------------
    // UNKNOWN ROUTE
    // ------------------------------------------------

    return textResponse(
      res,
      404,
      'API route not found.',
      origin
    )
  } catch (error) {
    console.error('API error:', error)

    return jsonResponse(
      res,
      500,
      {
        message: 'Internal server error.',
        error:
          process.env.NODE_ENV ===
          'production'
            ? undefined
            : error.message,
      },
      origin
    )
  }
}

// --------------------------------------------------
// START SERVER
// --------------------------------------------------

async function startServer() {
  try {
    await mongoClient.connect()

    db = mongoClient.db(DB_NAME)

    users = db.collection('users')
    pharmacies = db.collection('pharmacies')
    inventory = db.collection('inventory')
    feedback = db.collection('feedback')

    await users.createIndex(
      { email: 1 },
      { unique: true }
    )

    await users.createIndex(
      { mobile: 1 },
      { unique: true }
    )

    await pharmacies.createIndex(
      { licenseNumber: 1 },
      { unique: true }
    )

    // Create initial inventory if it does not exist
    const existingInventory =
      await inventory.findOne({
        type: 'main',
      })

    if (!existingInventory) {
      await inventory.insertOne({
        type: 'main',
        ...initialInventory,
        updatedAt:
          new Date().toISOString(),
      })
    }

    const server =
      http.createServer(handleRequest)

    server.listen(
      PORT,
      '0.0.0.0',
      () => {
        console.log(
          `MediTrack API listening at http://localhost:${PORT}`
        )

        console.log(
          'CORS: localhost/127.0.0.1 development ports are allowed.'
        )
      }
    )

    process.on(
      'SIGINT',
      async () => {
        console.log(
          '\nShutting down MediTrack API...'
        )

        server.close(async () => {
          await mongoClient.close()
          process.exit(0)
        })
      }
    )

    process.on(
      'SIGTERM',
      async () => {
        server.close(async () => {
          await mongoClient.close()
          process.exit(0)
        })
      }
    )
  } catch (error) {
    console.error(
      'Failed to start MediTrack API:',
      error
    )

    process.exit(1)
  }
}

startServer()