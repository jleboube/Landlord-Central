<div align="center">

# RentalAdmin - Property Management Web Application

![Next.js](https://img.shields.io/badge/Next.js-000000?logo=nextdotjs&logoColor=fff)
![React](https://img.shields.io/badge/React-61DAFB?logo=react&logoColor=000)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=fff)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=fff)
![Prisma](https://img.shields.io/badge/Prisma-2D3748?logo=prisma&logoColor=fff)
![Docker](https://img.shields.io/badge/Docker-2496ED?logo=docker&logoColor=fff)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-06B6D4?logo=tailwindcss&logoColor=fff)

[!["Buy Me A Coffee"](https://www.buymeacoffee.com/assets/img/custom_images/orange_img.png)](https://www.buymeacoffee.com/muscl3n3rd)

A comprehensive web-based platform for rental property owners to streamline management tasks. Built with Next.js 16, TypeScript, PostgreSQL, and Docker.

[Features](#features) • [Tech Stack](#tech-stack) • [Quick Start](#getting-started) • [API Docs](#api-routes)

</div>

## Features

- **Property Management**: Add, edit, and manage rental properties with details like unit type, square footage, and tenant information.
- **Maintenance Tracking**: Record maintenance tasks, set reminders, and track completion dates.
- **Billing & Invoicing**: Generate invoices, track payments, and manage rent collection.
- **Vacancy Publicity**: Create listings for vacant properties with one-click posting options.
- **Investment Feed**: Find potential rental investment properties within a 50-mile radius, prioritized by high-demand areas.
- **Multi-platform Authentication**: Sign in with Google OAuth or email/password.

## Tech Stack

- **Frontend**: Next.js 14 (App Router), React 19, TypeScript, Tailwind CSS
- **Backend**: Next.js API Routes, Prisma ORM
- **Database**: PostgreSQL
- **Authentication**: NextAuth.js (Google OAuth + Credentials)
- **Payment**: Stripe Integration
- **Containerization**: Docker & Docker Compose

## Getting Started

### Prerequisites

- Node.js 20+
- Docker & Docker Compose
- npm or yarn

### Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd rental-admin
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   ```bash
   cp .env.example .env
   ```
   Edit `.env` with your configuration values.

4. Start the database with Docker:
   ```bash
   docker compose up db -d
   ```

5. Generate Prisma client and run migrations:
   ```bash
   npx prisma generate
   npx prisma migrate dev
   ```

6. Start the development server:
   ```bash
   npm run dev
   ```

7. Open [http://localhost:3000](http://localhost:3000) in your browser.

### Running with Docker

To run the entire application with Docker:

```bash
docker compose up --build
```

The application will be available at [http://localhost:49152](http://localhost:49152).

## Project Structure

```
rental-admin/
├── prisma/
│   └── schema.prisma        # Database schema
├── src/
│   ├── app/
│   │   ├── (auth)/          # Auth pages (login, register)
│   │   ├── (dashboard)/     # Protected dashboard pages
│   │   └── api/             # API routes
│   ├── components/
│   │   ├── layout/          # Layout components
│   │   └── ui/              # UI components
│   └── lib/
│       ├── auth.ts          # Auth configuration
│       ├── db.ts            # Database client
│       ├── utils.ts         # Utility functions
│       └── validations.ts   # Zod schemas
├── docker-compose.yml
├── Dockerfile
└── package.json
```

## Environment Variables

| Variable | Description |
|----------|-------------|
| `DATABASE_URL` | PostgreSQL connection string |
| `NEXTAUTH_URL` | Application URL |
| `NEXTAUTH_SECRET` | NextAuth secret key |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `STRIPE_SECRET_KEY` | Stripe secret key |
| `STRIPE_PUBLISHABLE_KEY` | Stripe publishable key |

## API Routes

- `GET/POST /api/properties` - Property CRUD
- `GET/PUT/DELETE /api/properties/[id]` - Single property operations
- `GET/POST /api/maintenance` - Maintenance tasks
- `GET/POST /api/invoices` - Invoice management
- `GET/POST /api/tenants` - Tenant management
- `GET/POST /api/vacancies` - Vacancy listings
- `GET /api/health` - Health check endpoint

## Development

### Running Tests

```bash
npm run test
```

### Linting

```bash
npm run lint
```

### Database Migrations

```bash
npx prisma migrate dev --name <migration-name>
```

## Deployment

### Docker Production Build

```bash
docker compose -f docker-compose.yml up --build -d
```

### Manual Deployment

1. Build the application:
   ```bash
   npm run build
   ```

2. Start the production server:
   ```bash
   npm run start
   ```

## Security Features

- CSRF protection via NextAuth.js
- Password hashing with bcrypt
- Role-based access control
- Input validation with Zod
- Secure session management

## License

This project is proprietary and confidential.

## Author

Joe LeBoube

---

[![LinkedIn](https://custom-icon-badges.demolab.com/badge/LinkedIn-0A66C2?logo=linkedin-white&logoColor=fff)](https://linkedin.com/in/joe-leboube)

Built with Next.js and deployed with Docker.
