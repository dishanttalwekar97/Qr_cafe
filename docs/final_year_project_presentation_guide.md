# Smart QR Cafe Ordering System with n8n Automation & Google API Integration
## Final Year Project Presentation & Synopsis Document

---

## 1. Project Title & Overview
- **Project Title:** Smart QR-Based Cafe Ordering & Management System with Automated Cafe Discovery and Personalized Outreach via n8n Automation
- **Domain:** Web Application Development, Real-Time Systems, Workflow Automation & API Integration
- **Tech Stack:** 
  - **Frontend:** React 18, Vite, TailwindCSS, Socket.IO-client, Recharts, Lucide Icons
  - **Backend:** Node.js, Express.js, MongoDB, Mongoose, Socket.IO, JWT Auth, Multer, QRCode
  - **Automation & Integration:** n8n Workflow Engine, Google Places API (Maps Platform), WhatsApp / SMS / Email Gateway Services

---

## 2. Abstract
Traditional cafe ordering processes heavily rely on manual waiter interactions, paper menus, and verbal kitchen communication. This leads to operational bottlenecks during peak hours, order errors, delayed table turnover, and lack of customer engagement. 

This project presents a comprehensive, full-stack **Smart QR-Based Cafe Ordering System** integrated with **n8n workflow automation**. Customers scan table-specific QR codes on their smartphones to access a dynamic digital menu, place customized orders, and track order progress in real time without downloading any native application. The backend processes orders using **Node.js, Express, and MongoDB**, broadcasting live updates to the Kitchen Display System (KDS) and Admin Dashboard via **Socket.IO** web-sockets.

Additionally, to extend business outreach and automation, the system incorporates an **n8n Automation Engine** that queries the **Google Places API** to discover cafes dynamically, extracts location metadata and contact info, and generates tailored promotional or engagement messages sent via automated channels (e.g., WhatsApp, SMS, or Email). The combined architecture streamlines in-house dining operations while providing a automated marketing engine for cafe expansion and customer engagement.

---

## 3. Introduction
In the post-pandemic digital era, contactless service, real-time feedback, and automated workflows have become standard expectations in the hospitality and food industry. Traditional POS (Point of Sale) systems are often rigid, expensive, and require dedicated hardware. 

The **Smart QR Cafe System** addresses these issues by offering a web-first, hardware-agnostic solution. It bridges three core stakeholders:
1. **The Customer:** Enjoys frictionless ordering, instant menu search/filtering, and real-time status updates directly on their personal mobile browser.
2. **The Kitchen Staff:** Benefits from a visual digital order queue (Kitchen Display System - KDS) with auditory alerts, reducing verbal miscommunications and paper ticket loss.
3. **The Cafe Owner / Administrator:** Gains total control over menu items, table QR generation, live orders, and business performance analytics (revenue, top-selling items).

Furthermore, modern cafes require automated outreach to connect with local patrons and partner establishments. By leveraging **n8n** (an open-source workflow automation tool) combined with **Google Places API**, the project automates cafe location discovery and personalized messaging pipelines, demonstrating how modern web systems can integrate operational technology with automated marketing.

---

## 4. Problem Statement
Despite advancements in technology, many independent cafes face significant operational and marketing challenges:
1. **High In-House Operational Bottlenecks:** Long queues at counters, waiting for waiters during rush hours, and miscommunicated order items result in poor customer satisfaction and revenue loss.
2. **Paper Menu & Inflexible Updates:** Modifying menu prices or out-of-stock items on printed menus is costly and slow.
3. **Lack of Real-Time Coordination:** Kitchen staff and front-desk waiters often lack synchronized visibility, causing delayed food delivery and order fulfillment errors.
4. **Manual & Inefficient Marketing Outreach:** Finding potential cafe clients or target local cafes for business network expansion requires tedious manual web searches, copying contacts, and manually typing messages.
5. **No Centralized Data Insights:** Cafe owners lack simple real-time visualization of top-performing dishes, revenue trends, and peak ordering hours.

---

## 5. Objectives
1. **Develop a Contactless QR-Based Ordering Interface:** Enable customers to scan table-specific QR codes, browse categorized menus, add items to cart, and place orders without app installation.
2. **Build a Real-Time Synchronization Layer:** Implement **Socket.IO** web-sockets to push live order notifications instantly to kitchen displays and admin screens without manual page reloads.
3. **Provide an Interactive Kitchen Display System (KDS):** Design a dedicated view for kitchen staff with audio alerts and one-click status progression (`Placed` $\rightarrow$ `Preparing` $\rightarrow$ `Ready` $\rightarrow$ `Served`).
4. **Develop Admin Management & Analytics:** Build secure JWT-authenticated admin panels for menu management (with image upload), table QR code generation/download, and revenue/item sales analytics using **Recharts**.
5. **Implement n8n Automation with Google Places API:**
   - Automatically search and extract cafe data (Name, Rating, Address, Phone, Website) using Google Places API.
   - Design an n8n workflow to format customized marketing messages based on retrieved cafe attributes.
   - Dispatch personalized outreach messages via automated communication channels (WhatsApp / Email / Webhook).

---

## 6. System Architecture & Tech Stack

### A. Tech Stack Breakdown
| Layer | Technology Used | Purpose / Function |
|---|---|---|
| **Frontend** | React 18, Vite | Component-based UI structure, fast bundler |
| **Styling** | TailwindCSS, Custom CSS | Modern dark theme, responsive design |
| **Backend** | Node.js, Express.js | RESTful API server & request routing |
| **Database** | MongoDB, Mongoose | NoSQL database for document storage (Orders, Menu, Tables, Users) |
| **Real-time Engine** | Socket.IO | Web-socket bidirectional event communication |
| **Auth & Security** | JWT, bcryptjs | Admin authentication & password hashing |
| **File Handling** | Multer | Menu item image upload handling |
| **Automation** | n8n | Flow-based workflow automation engine |
| **External API** | Google Places / Maps API | Cafe location discovery & metadata extraction |

---

### B. System Architecture Diagram (Conceptual)
```
 +-----------------------------------------------------------------------+
 |                            CLIENT SIDE                                |
 |  +--------------------+  +--------------------+  +-----------------+  |
 |  | Customer Web App   |  | Kitchen Display    |  | Admin Dashboard |  |
 |  | (Scan QR / Order)  |  | (Live Order Queue) |  | & Analytics     |  |
 |  +---------+----------+  +---------+----------+  +--------+--------+  |
 +------------|-----------------------|----------------------|-----------+
              |                       |                      |
              |       REST APIs & Socket.IO Events           |
              v                       v                      v
 +-----------------------------------------------------------------------+
 |                            SERVER SIDE                                |
 |                      Node.js / Express Server                         |
 |  +---------------------+   +---------------------+   +-------------+  |
 |  | Auth & Menu Routes  |   | Order Processing    |   | Socket Manager|  |
 |  +----------+----------+   +----------+----------+   +------+------+  |
 +-------------|-------------------------|---------------------|---------+
               |                         |                     |
               v                         v                     v
      +------------------+     +------------------+   +------------------+
      | MongoDB Database |     | Uploaded Images  |   | Real-Time Clients|
      +------------------+     +------------------+   +------------------+

 =========================================================================
                          AUTOMATION MODULE (n8n)
 =========================================================================
  [ Trigger / Cron / Webhook ] 
               │
               ▼
  [ Google Places API Node ] ──> Fetches Nearby Cafes, Ratings, Contact Info
               │
               ▼
  [ Data Transformation Node ] ──> Filters & Constructs Personalized Message
               │
               ▼
  [ Messaging Node ] ──> Sends customized WhatsApp / SMS / Email notification
```

---

## 7. Project Methodology & Key Modules

### Module 1: Customer Ordering Flow
- **QR Code Scanning:** Each table has a unique QR code pointing to `http://<domain>/table/<tableNumber>`.
- **Menu Browsing:** Filter items by category (Coffee, Snacks, Desserts, Beverages), search by name, view item details, tags (Veg/Non-Veg/Spicy), and prices.
- **Cart & Checkout:** Add items with custom notes (e.g., "extra sugar", "less ice"). Place order with optional customer name and mobile number.
- **Live Status Tracking:** Customer tracks real-time progress (`Placed` $\rightarrow$ `Preparing` $\rightarrow$ `Ready` $\rightarrow$ `Served`) and can trigger a "Call Waiter" button emitting a Socket event to staff.

### Module 2: Kitchen Display System (KDS)
- **Instant Order Arrival:** Socket listener `newOrder` catches new orders instantly. Plays audio chime to alert chefs.
- **Visual Order Cards:** Displays table number, items, quantities, special instructions, and elapsed time.
- **One-Touch Actions:** Buttons to update status directly (`Preparing`, `Ready`). Updates are broadcast back to customer & admin screens in real-time.

### Module 3: Admin & Analytics Module
- **Security:** Secure Login screen with JWT token generation stored in local storage.
- **Menu Management:** CRUD operations for menu items with image uploads via Multer. Toggle item availability (`In Stock` / `Out of Stock`).
- **Table QR Management:** Dynamically add new tables and auto-generate QR codes formatted as PNG images available for instant download.
- **Business Analytics:** Visual representation of total revenue, daily order count, average order value, and top-selling dishes powered by **Recharts**.

### Module 4: n8n Automation & Google API Workflow
- **Workflow Trigger:** Initiated via schedule (Cron), HTTP Webhook, or manual trigger inside n8n.
- **Google Places API Node:** Sends HTTP GET request to Google Maps Places API (`/maps/api/place/textsearch/json` or `nearbysearch/json`) specifying location coordinates, radius, or search query (e.g., `"cafes in [City Name]"`).
- **Data Filtering & Formatting:**
  - Extracts parameters: `Name`, `Formatted Address`, `Rating`, `User Ratings Total`, `Place ID`, `Phone Number` (via Place Details API).
  - Passes data through JavaScript Code node inside n8n to compose a custom offer or engagement message:
    > *"Hello [Cafe Name] Team! We noticed your cafe has an impressive rating of [Rating]★ on Google Maps. Upgrade your dining experience with our Smart QR Ordering System to serve customers faster during peak hours!"*
- **Message Dispatch:** Sends structured payload to WhatsApp Business API / Twilio SMS / Telegram Bot / SendGrid Email node for execution.

---

## 8. Presentation Slides Outline (Ready-to-Use Structure)

| Slide # | Slide Title | Core Bullet Points to Present |
|---|---|---|
| **Slide 1** | Title Slide | Project Title, Student Name, Roll No., Supervisor/Guide Name, Department |
| **Slide 2** | Abstract | Brief summary of Smart QR ordering, MERN stack + Socket.IO real-time capabilities & n8n Google API automation |
| **Slide 3** | Problem Statement | Operational delays, paper menu updates, waiter dependencies, lack of real-time kitchen sync, manual marketing effort |
| **Slide 4** | Project Objectives | Self-service QR ordering, real-time order broadcast, KDS display, Admin analytics, n8n automated cafe discovery |
| **Slide 5** | Tech Stack & Tools | React 18, Vite, TailwindCSS, Node.js, Express, MongoDB, Socket.IO, n8n Engine, Google Places API |
| **Slide 6** | System Architecture | Diagram illustrating Client (Customer/Kitchen/Admin) $\leftrightarrow$ Node.js Server $\leftrightarrow$ MongoDB $\leftrightarrow$ n8n Automation Engine |
| **Slide 7** | Key Modules (Ordering & Kitchen) | QR table routing, cart & item notes, socket order events, KDS sound alerts & status transitions |
| **Slide 8** | Admin & Analytics Module | Menu CRUD with image uploads, dynamic table QR code generator, Recharts revenue & sales insights |
| **Slide 9** | n8n & Google API Automation | Google Places API integration, automated data parsing, dynamic message customization, multi-channel dispatch |
| **Slide 10** | Live Demonstration / Screenshots | Show Customer Menu UI, Kitchen KDS, Admin Analytics, and n8n Workflow canvas execution |
| **Slide 11** | Future Scope | Multi-tenant SaaS architecture, AI recommendation engine (Gemini API), online payment gateway (Razorpay), loyalty rewards |
| **Slide 12** | Conclusion & Q&A | Summary of business impact (faster turnover, 0 order errors, automated outreach), open floor for questions |

---

## 9. Future Scope & System Enhancements
1. **Multi-Tenant SaaS Infrastructure:** Transform the single-cafe application into a multi-restaurant platform where multiple cafe owners can register, create sub-domains, and customize their branding.
2. **AI-Powered Menu Recommendations:** Integrate Google Gemini AI to analyze customer order history or time of day (e.g., suggesting cold coffee during warm afternoons or combos during lunch).
3. **Payment Gateway Integration:** Incorporate Razorpay / Stripe for UPI, Credit/Debit card payments directly at checkout prior to order submission.
4. **Automated WhatsApp Order Confirmation & Receipts:** Extend n8n workflows to auto-send digital bills and feedback surveys directly to customer WhatsApp numbers upon order completion.
5. **Inventory & Stock Management:** Auto-deduct raw ingredient inventory when items are ordered and alert managers via n8n when stock drops below threshold levels.

---

## 10. References & Technical Standards
1. **MERN Stack Documentation:** MongoDB Mongoose Docs, Express API Reference, React 18 Specification.
2. **Socket.IO:** Real-time Bidirectional Event-Based Communication Framework documentation.
3. **n8n Workflow Automation:** Official n8n Documentation, Node Development & Webhook Architecture.
4. **Google Maps Platform:** Google Places API (Text Search, Nearby Search, and Place Details) Documentation.
5. **Web Standards:** RESTful API Design Principles, JWT Authentication & Authorization Standards (RFC 7519).
