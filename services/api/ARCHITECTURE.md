# Pharmacy Backend Refactor

## Refactored Folder Structure

```text
services/api
  server.js
  .env.example
  /src
    /config
      db.js
      constants.js
      upload.js
    /controllers
      authController.js
      medicineController.js
      inventoryController.js
      prescriptionController.js
      orderController.js
      doctorController.js
      bannerController.js
      healthController.js
    /middlewares
      auth.js
      rbac.js
      validate.js
      errorHandler.js
    /models
      User.js
      Medicine.js
      Inventory.js
      Store.js
      Order.js
      Prescription.js
      DoctorStatus.js
      Banner.js
    /routes
      index.js
      authRoutes.js
      medicineRoutes.js
      inventoryRoutes.js
      prescriptionRoutes.js
      orderRoutes.js
      doctorRoutes.js
      bannerRoutes.js
    /services
      authService.js
      ocrService.js
      inventoryService.js
      orderService.js
    /utils
      asyncHandler.js
      fileDb.js
      id.js
    /validators
      schemas.js
```

## Architecture

- Entry: `server.js`
- App composition: `src/app.js`
- Route -> Controller -> Service pattern
- Validation: Zod schemas in `src/validators`
- Security: JWT auth + role-based access middleware
- OCR module: `src/services/ocrService.js`
- Storage mode:
  - Runtime currently uses `data/db.json` through `src/utils/fileDb.js`
  - MongoDB schemas are ready in `src/models/*`

## Critical Rules Implemented

- Prescription medicines require approved prescription before order creation
- Schedule-H medicines are blocked for `outside` delivery type
- Inventory is branch-specific (`branch_id` mandatory)
- Bill OCR upload only returns extracted rows and requires admin confirmation before save

## Key APIs

- POST `/api/login`
- GET `/api/medicines`
- GET `/api/medicines/:id`
- POST `/api/inventory/upload-bill`
- POST `/api/inventory/upload-file`
- GET `/api/inventory`
- POST `/api/prescriptions/upload`
- GET `/api/prescriptions`
- POST `/api/prescriptions/approve`
- POST `/api/orders`
- GET `/api/orders`
- GET `/api/doctor/status`
- POST `/api/doctor/toggle`
- GET `/api/banners`
- POST `/api/banners`

## Example Responses

### POST /api/login
```json
{
  "token": "<jwt>",
  "user": {
    "id": "user-123",
    "role": "admin",
    "name": "Store Admin",
    "phone": "9876543210"
  }
}
```

### POST /api/inventory/upload-bill
```json
{
  "requires_confirmation": true,
  "extracted_count": 3,
  "extracted_rows": [
    { "medicine_name": "Dolo 650", "quantity": 40, "rawLine": "Dolo 650 | 40" }
  ],
  "preview_text": "..."
}
```

### POST /api/orders
```json
{
  "id": "order-...",
  "user_id": "user-...",
  "medicines": [
    {
      "medicine_id": "med-...",
      "medicine_name": "Dolo 650",
      "quantity": 2,
      "branch_id": "branch-1",
      "unit_price": 20
    }
  ],
  "total_price": 40,
  "status": "pending",
  "delivery_type": "local"
}
```
