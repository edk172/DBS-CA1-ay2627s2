
# HydroMax Shop

**Module:** ST0525 Database Systems (DBS)  
**Assignment:** CA1 Individual Assignment  
**Developer:** Eaindray Kyaw  
**Class:** DIT/FT/2A/26  
**Institution:** Singapore Polytechnic

## 1. Project Overview

HydroMax Shop is a web-based e-commerce application for stainless steel bottles.

This project extends the provided starter application by implementing database-driven review management, comment management and sales order analysis features.

Members can manage reviews of their purchased products and participate in discussions, while administrators can retrieve and analyse sales records using different filtering, sorting and aggregation options.

The five existing database table structures have been preserved. Additional review and comment tables were introduced to support the new functionalities.

---

## 2. Implemented Features

### Member Features

#### Review Management

- View eligible completed purchases.
- Create reviews with ratings from 1 to 5.
- Retrieve previously submitted reviews.
- Update and delete personal reviews.
- Prevent duplicate reviews for the same product within an order.
- Display verified purchase labels.
- Display review creation and last-updated timestamps.

#### Comment Management

- Post comments on other members' reviews.
- Reply to existing comments.
- Support multiple levels of nested replies.
- Allow review authors to reply to comments posted by other members.
- Prevent review authors from posting main comments on their own reviews.
- Delete personal comments.
- Automatically remove dependent replies when their parent comment is deleted.

### Administrator Features

#### Sales Order Summary

- Filter records by:
  - Start and end dates
  - Product category
  - Customer gender
  - Order status
  - Customer age group at the time of purchase
- Sort product performance and detailed order records independently.
- Retrieve overall sales statistics.
- View estimated completed sales revenue by product category.
- Analyse individual product sales performance.
- Retrieve detailed sales order records.
- Export sales records using the application's CSV export functionality.

### Validation and Access Control

- JWT authentication applied to protected routes.
- Administrator-only access to sales order information.
- Review and comment ownership validation.
- Purchase eligibility and duplicate review validation.
- Input validation and meaningful error responses.
- Database constraints to maintain data integrity.

---

## 3. Technologies Used

| Technology | Purpose |
|---|---|
| HTML | Frontend page structure |
| CSS | Styling and layout |
| JavaScript | Frontend interaction and backend logic |
| Node.js | JavaScript runtime |
| Express.js | Backend server and API routing |
| PostgreSQL | Relational database management |
| PL/pgSQL and SQL | Database functions, queries and validation |
| pgAdmin 4 | Database administration |
| JWT | Authentication |
| bcrypt | Password hashing |
| dotenv | Environment variable configuration |
| Nodemon | Automatic server restart during development |
| Git and GitHub | Version control |

---

## 4. Prerequisites

Before running the application, ensure the following software is installed.

| Software | Purpose | Download |
|---|---|---|
| Node.js (LTS version) | Runs the backend application | https://nodejs.org/ |
| PostgreSQL | Stores and manages application data | https://www.postgresql.org/download/ |
| pgAdmin 4 | Provides a graphical interface for PostgreSQL | https://www.pgadmin.org/download/ |
| Git | Downloads the project repository | https://git-scm.com/downloads |
| Visual Studio Code | Opens and edits the project files | https://code.visualstudio.com/ |

Git is only required if you are cloning the repository. If you already have the submitted source code ZIP file, you can extract it instead.

### Verify the installation

Open PowerShell, Command Prompt or the VS Code terminal and run:

```bash
node -v
npm -v
git --version
```

Each command should display its installed version.

During PostgreSQL installation, remember the password configured for your PostgreSQL user. This password will be required when connecting the application to the database.

---

## 5. Installation

### Step 1: Obtain the source code

Clone this repository:

```bash
git clone https://github.com/edk172/DBS-CA1-ay2627s2.git
```

Alternatively, extract the submitted source code ZIP file.

### Step 2: Open the project

Open the repository folder in Visual Studio Code.

Navigate to the ecommerce directory using the terminal:

```bash
cd ecommerce
```

Ensure you are inside the folder containing `package.json` and `app.js`.

### Step 3: Install dependencies

Run:

```bash
npm install
```

This installs all dependencies defined in `package.json` and creates the `node_modules` directory.

There is no need to install each npm package individually.

---

## 6. Database Setup

The application requires a PostgreSQL database containing the relevant tables, sample data and database functions.

### Step 1: Open pgAdmin 4

1. Launch pgAdmin 4.
2. Expand the Servers section.
3. Connect to your local PostgreSQL server.
4. Enter your PostgreSQL password when prompted.

If you do not have a local server registered, register one using your local PostgreSQL connection details.

The default local PostgreSQL connection commonly uses:

- Host: localhost
- Port: 5432
- Username: postgres

Use your actual installation settings if they are different.

### Step 2: Create the database

1. Right-click Databases.
2. Select Create > Database.
3. Enter the database name `ecommerce`.
4. Click Save.

Use a new or empty database for the initial setup.

**Warning:** The table creation script contains DROP TABLE statements. Running it on an existing database may remove existing application data.

### Step 3: Execute the SQL scripts

Expand the newly created ecommerce database, right-click it and select Query Tool.

The following SQL files are located in the ecommerce directory.

| Execution Order | SQL File | Purpose |
|---|---|---|
| 1 | CreateDbTable.sql | Creates the existing and additional database tables, constraints and indexes. |
| 2 | SeedData.sql | Populates the database with the provided sample data. |
| 3 | functions_&_stored_procedures.sql | Creates the database functions used by the application. |

For each SQL file:

1. Open the file in the pgAdmin Query Tool using the Open File button.
2. Ensure the Query Tool is connected to the ecommerce database.
3. Execute the entire script using the Execute button.
4. Check the Messages tab for errors before proceeding to the next file.

Execute the files in the specified order.

### Step 4: Verify database tables

Run the following query in pgAdmin:

```sql
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_type = 'BASE TABLE'
ORDER BY table_name;
```

The following seven application tables should be available:

```text
comment
member
member_role
product
review
sale_order
sale_order_item
```

### Step 5: Verify sample data

```sql
SELECT COUNT(*) AS total_members
FROM public.member;

SELECT COUNT(*) AS total_products
FROM public.product;

SELECT COUNT(*) AS total_orders
FROM public.sale_order;
```

The sample member, product and sales order tables should contain records after successful execution of SeedData.sql.

### Step 6: Verify database functions

```sql
SELECT proname AS function_name
FROM pg_proc
WHERE pronamespace = 'public'::regnamespace
ORDER BY function_name;
```

Confirm that the ten application functions listed in Section 10 are available.

### Using the Submitted Database Backup

Alternatively, the submitted database backup can be restored according to the PostgreSQL backup and restore instructions provided for the assignment.

Use an empty database when restoring the full backup.

A full database backup that already includes the schema, data and functions does not require the three setup scripts to be executed again.

---

## 7. Environment Variable Configuration

Environment variables allow the application to connect to PostgreSQL and configure authentication without storing sensitive information directly in the source code.

### Step 1: Create a .env file

Inside the ecommerce directory, create a file named `.env` at the same level as `app.js` and `package.json`.

### Step 2: Configure the environment variables

Add the following configuration:

```env
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=YOUR_POSTGRESQL_PASSWORD
DB_NAME=ecommerce

JWT_SECRET=YOUR_GENERATED_JWT_SECRET
JWT_EXPIRES_IN=1d
SESSION_SECRET=YOUR_GENERATED_SESSION_SECRET

PORT=3000
NODE_ENV=development
```

Replace the placeholder values before starting the application.

### Environment variable descriptions

| Variable | Description |
|---|---|
| DB_HOST | PostgreSQL server address |
| DB_PORT | PostgreSQL connection port |
| DB_USER | PostgreSQL username |
| DB_PASSWORD | Password for the PostgreSQL user |
| DB_NAME | Name of the application database |
| JWT_SECRET | Secret used to sign and verify JWT tokens |
| JWT_EXPIRES_IN | JWT token expiration duration |
| SESSION_SECRET | Secret for the application's session configuration, if used |
| PORT | Port used by the web application |
| NODE_ENV | Application environment |

The application port and database port serve different purposes:

- Port 3000 is used to access the web application.
- Port 5432 is used to connect to PostgreSQL.

### Step 3: Generate secure secrets

You can generate a random secret using Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Run this command twice to generate separate values for JWT_SECRET and SESSION_SECRET.

### Security Notice

- Do not commit the .env file to GitHub.
- Do not expose database passwords or secret keys.
- Use your own local database connection details.
- Keep the .env file inside the ecommerce directory.

---

## 8. Running the Application

Ensure PostgreSQL is running and the database setup has been completed.

From the ecommerce directory, execute either of the following commands.

### Development Mode

```bash
npm run dev
```

This runs the application using Nodemon and automatically restarts the server when source files are modified.

### Normal Mode

```bash
npm start
```

This starts the application using Node.js.

Use only one of these commands at a time.

### Access the Application

Open a web browser and navigate to:

```text
http://localhost:3000/auth/login/
```

If a different PORT value was configured in the .env file, replace 3000 with that port number.

Keep the terminal running while using the application.

To stop the server, press:

```text
Ctrl + C
```

---

## 9. Using and Reviewing the Application

### Member Access

Log in using a valid member account from the provided sample data.

New members can also register through the application. However, newly registered members without completed purchases will not have eligible purchases to review.

For review management testing, use a sample member account with completed purchases, such as johnsmith.

Use the demonstration login credentials provided with the project or communicated separately to the reviewer.

### Review Management

1. Log in as a member with completed purchases.
2. Navigate to Write a Review.
3. Select an eligible purchase under the To Review tab.
4. Select a rating and enter a review.
5. Submit the review.
6. Navigate to My Reviews to view, update or delete the submitted review.

### Comment Management

1. Log in as a member.
2. Navigate to Products.
3. Locate a product containing a review written by another member.
4. Post a comment under that review.
5. Use another account to test replies and nested discussions.
6. Delete your own comment to test cascading reply removal.

If no suitable review exists, create one using a member account with an eligible completed purchase first.

### Administrator Access

Log in using the administrator account with the provided administrator credentials.

Navigate to the Sales Order Summary dashboard.

The administrator can:

1. Retrieve all sales records without filters.
2. Apply one or multiple filtering conditions.
3. Change product performance sorting.
4. Change detailed order record sorting.
5. Compare sales statistics and product performance.
6. Export the retrieved records.

The provided sample sales orders are from 2025. When testing date filters, select a date range containing the sample sales data.

For example:

- Start Date: 01/01/2025
- End Date: 31/05/2025
- Order Status: Completed
- Age Group at Purchase: 18–24

---

## 10. Database Functions

The main database operations are implemented as PostgreSQL functions.

### Review Management

| Function | Purpose |
|---|---|
| create_review() | Creates a review after validating purchase eligibility, ownership and input. |
| get_reviews() | Retrieves reviews belonging to a particular member. |
| update_review() | Updates a review with ownership and input validation. |
| delete_review() | Deletes a review belonging to the requesting member. |

### Supporting Review Functions

| Function | Purpose |
|---|---|
| get_reviewable_purchases() | Retrieves eligible completed purchases that have not already been reviewed. |
| get_product_reviews() | Retrieves product reviews together with associated comments and replies. |

### Comment Management

| Function | Purpose |
|---|---|
| create_comment() | Creates main comments and nested replies after validation. |
| get_comments() | Retrieves comments and nested replies in hierarchical order using a recursive CTE. |
| delete_comment() | Deletes a member's comment and automatically removes dependent replies. |

### Administrator Sales Analysis

| Function | Purpose |
|---|---|
| get_sale_order_summary() | Retrieves filtered, sorted and aggregated sales order information for administrators. |

---

## 11. Database Design and Assumptions

### Review Design

Each review is linked to a specific sale order item.

Customers may review the same product again if it was purchased in a different order, but duplicate reviews of the same product within the same order are prevented.

Only completed purchases are eligible for review submission.

### Comment Design

Main comments and nested replies are stored within the same comment table using a self-referencing relationship.

A composite foreign key ensures that replies belong to the same review as their parent comments.

Deleting a review automatically removes its associated discussions. Deleting a parent comment also removes its dependent replies.

Members cannot directly delete comments belonging to other members.

### Sales Revenue Calculation

The existing sale_order_item table does not store historical product prices.

Therefore, order values are calculated using the current product unit price multiplied by the quantity.

Sales revenue is presented as an estimated amount.

### Total Order Value and Completed Sales Revenue

Total order value includes all order items matching the selected filters.

Estimated completed sales revenue, units sold and average completed order value are calculated using completed orders only.

Orders without associated order items are excluded from the sales summary.

### Customer Age

Customer age is calculated using the customer's date of birth and the order date, allowing demographic analysis based on age at the time of purchase.

---

## 12. Project Structure

```text
ecommerce/
├── config/
│   └── database.js
│
├── controllers/
│   ├── adminController.js
│   ├── authController.js
│   ├── commentController.js
│   ├── productController.js
│   └── reviewController.js
│
├── middleware/
│   └── auth.js
│
├── models/
│   ├── adminModel.js
│   ├── authModel.js
│   ├── commentModel.js
│   ├── productModel.js
│   └── reviewModel.js
│
├── public/
│   ├── admin/
│   │   └── dashboard/
│   │       └── salesOrderSummary/
│   │           ├── index.html
│   │           ├── oldscript.js
│   │           ├── script.js
│   │           └── style.css
│   │
│   ├── auth/
|   |   └── login/
│   │       └── index.html/
│   │       └── script.js/
│   │       └── style.css/
|   |   └── register/
│   │       └── index.html/
│   │       └── script.js/
│   │       └── style.css/
│   │
│   ├── product/
│   │   └── retrieve/
│   │       ├── index.html
│   │       ├── script.js
│   │       └── style.css
│   │
│   └── review/
│       ├── create/
│       │   ├── index.html
│       │   └── script.js
│       ├── delete/
│       │   ├── index.html
│       │   └── script.js
│       ├── retrieve/
│       │   └── all/
│       │       ├── index.html
│       │       └── script.js
│       ├── update/
│       │   ├── index.html
│       │   └── script.js
│       └── style.css
│
├── routes/
│   ├── admin.js
│   ├── auth.js
│   ├── comment.js
│   ├── products.js
│   └── reviews.js
│
├── .gitignore
├── app.js
├── CreateDbTable.sql
├── functions_&_stored_procedures.sql
├── generateHash.js
├── package-lock.json
├── package.json
├── README.md
└── SeedData.sql
```

### Directory Responsibilities

| Directory | Responsibility |
|---|---|
| config | Database connection and configuration |
| controllers | Request processing and response handling |
| middleware | Authentication and authorisation |
| models | Database communication |
| public | Frontend pages, styling and client-side JavaScript |
| routes | API endpoint definitions |

The `.env` file and `node_modules` directory are omitted from the structure above because they are configured or generated locally during setup and are not included in the submitted source code.

---

## 13. Application Architecture

The application follows a Model-View-Controller-based structure.

```text
Frontend
    ↓
API Routes
    ↓
Authentication and Authorisation Middleware
    ↓
Controllers
    ↓
Models
    ↓
PostgreSQL Database Functions
    ↓
Database Tables
```

The frontend sends API requests to the Express backend.

The backend validates requests, calls the appropriate PostgreSQL functions and returns the results to the frontend.

The main data retrieval, manipulation, aggregation and business validation logic is implemented within the database functions.

---

## 14. Manual Verification Checklist

After completing the setup, use the following checklist to verify the application.

### Review Management

- [ ] Eligible completed purchases are displayed.
- [ ] A valid review can be created.
- [ ] Previously submitted reviews can be retrieved.
- [ ] Personal reviews can be updated.
- [ ] Personal reviews can be deleted.
- [ ] Invalid ratings and duplicate reviews are rejected.
- [ ] Members cannot modify reviews belonging to other members.

### Comment Management

- [ ] Main comments can be submitted.
- [ ] Replies and nested replies can be created.
- [ ] Comments are displayed in hierarchical order.
- [ ] Personal comments can be deleted.
- [ ] Dependent replies are removed through cascading deletion.
- [ ] Invalid comment submissions are rejected.
- [ ] Members cannot directly delete other members' comments.

### Sales Order Summary

- [ ] Overall sales statistics are displayed.
- [ ] Multiple filters can be applied together.
- [ ] Product performance can be sorted independently.
- [ ] Detailed sales records can be sorted independently.
- [ ] Non-completed orders are excluded from completed sales revenue.
- [ ] Empty results are handled correctly.
- [ ] Invalid date ranges are rejected.
- [ ] Non-administrator API requests are rejected.

---

### Optional Backend API Testing

Postman can be used to test backend API endpoints independently
of the frontend interface.

Ensure the application server and PostgreSQL database are running
before sending API requests.

#### Example: Sales Order Summary API

- Method: GET
- Endpoint:

```text
http://localhost:3000/api/admin/dashboard/salesOrderSummary
```

| Test Condition | Expected HTTP Status |
|---|---|
| Valid administrator JWT token | 200 OK |
| No authentication token | 401 Unauthorized |
| Valid non-administrator JWT token | 403 Forbidden |

For authenticated requests, select Bearer Token under the
Authorization tab in Postman and provide a valid JWT token
obtained after logging into the application.

Do not expose or commit authentication tokens.

These tests verify that access restrictions are enforced
by the backend independently of the frontend interface.

## 15. Troubleshooting

| Problem | Possible Solution |
|---|---|
| node or npm is not recognised | Install Node.js and reopen the terminal. |
| Cannot find required modules | Run npm install inside the ecommerce directory. |
| Cannot connect to PostgreSQL | Ensure the database server is running and check the .env configuration. |
| Password authentication failed | Verify the PostgreSQL username and password. |
| Database does not exist | Create the database specified in DB_NAME. |
| Relation does not exist | Execute CreateDbTable.sql in the correct database. |
| Function does not exist | Confirm that the database functions have been installed. |
| No products or sales records | Ensure SeedData.sql has been executed successfully. |
| No eligible purchases | Use a member account with completed and unreviewed purchases. |
| Port already in use | Stop the other application or configure another PORT value. |
| Cannot log in | Verify account credentials and confirm the sample member data exists. |
| Administrator access denied | Confirm that the account has the administrator role. |
| No sales match the filters | Reset the filters or select a date range covering the sample data. |

---

## 16. Version Control

The project was developed using Git and GitHub, with separate feature branches for:

- Review Management
- Comment Management
- Admin Dashboard

The completed features were integrated into the main branch through pull requests.

Development history and implementation details can be reviewed through the repository's commits and pull requests.

---

## 17. Acknowledgement

This project was developed using the starter e-commerce application provided for the ST0525 Database Systems CA1 assignment at Singapore Polytechnic.

The existing application was extended with database-driven review management, comment management and sales order analysis functionalities.
