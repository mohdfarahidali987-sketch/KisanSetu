# 🌾 KisanSetu

### Digital Agricultural Platform Connecting Farmers, Sugar Mills & Local Kolhus

KisanSetu is a full-stack agricultural platform that connects farmers with sugar mills and local kolhus. It enables farmers to manage their farms and crops, compare buyers, view purchasing rates, and access digital sugarcane slips (Parchi).

The application uses **JWT authentication** and **role-based authorization** to provide different capabilities for Farmers, Sugar Mills, and Kolhu owners.

---

## 🚀 Features

### 👨‍🌾 Farmer

- Farmer registration and login
- JWT-based authentication
- Farmer profile
- Farm management
- Crop management
- Compare sugar mills and kolhus
- View sugarcane purchasing rates
- View transportation rates
- View digital sugarcane Parchi
- View payment information
- Role-based farmer dashboard

### 🏭 Sugar Mill

- Mill registration and login
- Mill profile setup
- Sugarcane purchasing rate management
- Transportation rate management
- Generate digital sugarcane Parchi
- Role-based mill dashboard

### ⚙️ Kolhu

- Kolhu registration and login
- Kolhu profile setup
- Sugarcane purchasing rate management
- Transportation rate management
- Role-based kolhu dashboard

---

## 🔄 Application Flow

```text
                         KisanSetu
                            │
              ┌─────────────┼─────────────┐
              │             │             │
              ▼             ▼             ▼
           Farmer          Mill         Kolhu
              │             │             │
              ▼             ▼             ▼
          Profile        Profile       Profile
              │             │             │
          Farm/Crop        Rate          Rate
              │             │             │
              └─────────────┼─────────────┘
                            │
                            ▼
                     Buyer Comparison
                            │
                            ▼
                     Sugarcane Parchi
                            │
                            ▼
                          Farmer

KisanSetu
│
├── frontend/
│   ├── src/
│   │   ├── pages/
│   │   │   ├── Login.tsx
│   │   │   ├── Signup.tsx
│   │   │   ├── Dashboard.tsx
│   │   │   ├── Farm.tsx
│   │   │   ├── CompareBuyers.tsx
│   │   │   ├── Slips.tsx
│   │   │   ├── Payments.tsx
│   │   │   ├── MillDashboard.tsx
│   │   │   ├── MillSetup.tsx
│   │   │   ├── KolhuDashboard.tsx
│   │   │   └── KolhuSetup.tsx
│   │   │
│   │   ├── services/
│   │   │   └── api.ts
│   │   │
│   │   ├── App.tsx
│   │   └── main.tsx
│   │
│   └── package.json
│
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   └── migrations/
│   │
│   ├── src/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   ├── services/
│   │   └── utils/
│   │
│   └── package.json
│
├── README.md
└── .gitignore