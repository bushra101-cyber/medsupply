# MedSupply

**Smarter medicine distribution. Healthier communities.**

MedSupply is a calm, human-centered healthcare medicine supply platform built for hospital pharmacists, inventory managers, and healthcare administrators. It helps clinical teams spot upcoming shortages early, redistribute surplus stock across facilities safely, manage FEFO expiry priorities, and plan supplier replenishment.

---

## Quick Start (Open the Website Locally)

### Prerequisites

- **Node.js** 18+ (tested with Node 24)
- **npm** 9+

### Run Locally

1. **Clone the repository**
   ```bash
   git clone https://github.com/bushra101-cyber/medsupply.git
   cd medsupply
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start the development server**
   ```bash
   npm run dev
   ```

4. **Open in your browser**
   Visit the local URL printed in your terminal (typically `http://localhost:5173`).

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the local Vite development server |
| `npm run build` | Type-check (`tsc -b`) and build the production bundle into `dist/` |
| `npm run preview` | Serve the production `dist/` build locally |
| `npm run lint` | Run TypeScript compiler checks (`tsc --noEmit`) |

---

## What's Inside

- **Overview**: Answers what needs attention today, where needed medicine is available, and what to do next, with a concise inventory health chart.
- **Inventory & Expiry (FEFO Watch)**: Search and filter across 5 simulated facilities and 14 medicines, inspect batch-level FEFO priority and 14-day consumption charts, log dispensing, adjust safety minimums, and add new batches.
- **Forecasts**: Plain-language shortage predictions computed from historical daily consumption and usable stock, with 10-day stock runway projections.
- **Transfers**: Constraint-checked redistribution proposals that never move expired stock, keep sending facilities above their safety reserve, and verify the receiving clinic can consume batches before expiry.
- **Procurement**: Replenishment calculations combining forecast demand, current stock, incoming orders, safety minimums, and supplier lead times.
- **Reports**: One-click CSV exports for Inventory Health, Shortage Forecasts, Transfer Logs, Procurement Orders, and Expiry & FEFO Audits.
- **Local Persistence**: All edits, transfers, orders, and settings are saved automatically in `localStorage` (`medsupply_platform_state_v2`). Use **Settings → Reset sample data** anytime to restore the initial state.

---

## Tech Stack

- **React 19** + **TypeScript**
- **Vite 6** + **Tailwind CSS v4**
- **Recharts** for charts
- **Lucide React** for icons
