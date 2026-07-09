# Raghavendra Medicals Demo (Split Services)

This demo is now split into separate deployable services:

- API service (mobile-ready backend)
- Admin web service (standalone dashboard)
- Customer web service (standalone customer app)
- Mobile API contract document (OpenAPI-style)

## Services

- `services/api` -> Express API on port `4000`
- `services/admin-web` -> Express static admin app on port `4100`
- `services/customer-web` -> Express static customer app on port `4200`
- `contracts/mobile-api-contract.yaml` -> mobile integration contract

## Quick Start

1. Install workspace dependencies

```bash
npm install
```

2. Run both services together

```bash
npm run dev
```

3. Open admin web

```text
http://localhost:4100
```

4. Open customer web

```text
http://localhost:4200
```

5. API base URL

```text
http://localhost:4000
```

## Demo Credentials

- Admin username: `admin`
- Admin phone: `9999999999`
- Admin password: `admin123`
- Customer phone examples: `9000000001`, `9000000002`, `9000000003`

## Included Admin Features

- Admin login
- Inventory add/delete and stock control
- OCR text parsing and stock update
- Prescription approval/rejection
- Order status management
- Doctor availability toggle
- Banner management

## Demo Flow (Presentation Ready)

1. Login

- Admin: `POST /api/login` with `{ "role": "admin", "phone": "9999999999", "password": "admin123" }`
- Customer: `POST /api/login` with `{ "role": "customer", "phone": "9000000001" }`

2. View medicines

- `GET /api/medicines`
- Optional search: `GET /api/medicines?q=dolo`

3. Upload prescription (customer)

- `POST /api/prescriptions/upload` with form-data file and customer token

4. Admin approves prescription

- `POST /api/prescriptions/approve` with `{ "prescription_id": "...", "status": "approved" }`

5. Place order (customer)

- `POST /api/orders` with medicines + delivery details

6. Track order progression (admin)

- `PATCH /api/orders/:id/status` through:
	`pending -> approved -> out_for_delivery -> delivered`

7. Show doctor availability

- `GET /api/doctor/status`

8. Optional live summary/reset

- `GET /api/demo/summary`
- `GET /api/demo/reset`

## Notes

- This is a demo architecture split, ready for separate deployment.
- The API currently uses JSON file storage for local testing.
- OCR parsing is demo text extraction (not cloud OCR yet).

