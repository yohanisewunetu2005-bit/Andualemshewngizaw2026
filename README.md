# Ethiopian Military Hospital – Trauma Preparedness Unit (TPU)
## Staff Doctors Performance Monitoring, Competency Assessment & Professional Development System

**Developed by Dr. Andualem Shewangizaw (MD) © 2026**

---

### What's Included (v2.1.0)
- **Ethiopian Military Hospital Emblem & App Icons**: Custom Navy/Gold Military Medical Shield with Ethiopian tricolor crest on the PWA App Icon (`icon-192.png`, `icon-512.png`, `apple-touch-icon.png`, `emblem.svg`), Login Screen, Sidebar, Topbar, Dashboard Banner, and Printed PDF Reports. Super Admin can also upload a custom official hospital crest in **Settings** that automatically syncs to all supervisors.
- **Dedicated Super Admin & Custom Supervisor Provisioning**: Log in as Super Admin (`admin`) to create custom supervisor accounts with Ethiopian Military Ranks, generate passwords, copy a 1-click WhatsApp/Telegram login invite, disable demo quick-login buttons for live production, and let every user change their own password (`🔑`).
- **Pre-Seeded Ethiopian National Defense Force (ENDF) Medical Officer Ranks**: Built-in rank registry (`Brigadier General / ብርጋዴር ጄኔራል`, `Colonel / ኮሎኔል`, `Lieutenant Colonel / ሌተናል ኮሎኔል`, `Major / ሻለቃ`, `Captain / ሻምበል`, `First Lieutenant / መቶ አለቃ`, `Second Lieutenant / ምክትል መቶ አለቃ`, plus Civilian Specialists & Medical Officers) with filtering across Staff Directory & Dashboards.
- **100% Offline-First PWA (`IndexedDB` + `Service Worker`) + Multi-Supervisor Live Sync**: Supervisors can record attendance, daily activities, casualty drills, Private Wing duties, and 80-item six-domain competency assessments offline; when online or refreshed, every supervisor sees all synced updates automatically.

### Default Pre-Seeded Accounts
| Role | Military Rank | Username | Password |
| :--- | :--- | :--- | :--- |
| **Super Administrator** | Colonel (ኮሎኔል) | `admin` | `admin123` |
| **Unit Head** | Lieutenant Colonel (ሌተናል ኮሎኔል) | `unithead` | `unit123` |
| **Supervisor 1** | Major (ሻለቃ) | `supervisor1` | `sup123` |
| **Supervisor 2** | Major (ሻለቃ) | `supervisor2` | `sup123` |
| **Doctor Portal** | Major (ሻለቃ) | `dr.dawit` | `doc123` |
| **Hospital Management** | Brigadier General (ብርጋዴር ጄኔራል) | `director` | `dir123` |

> **Security Tip:** After deploying, log in as `admin`, change your password (`🔑`), create custom accounts for each real supervisor, and uncheck **Show Quick Demo Login Buttons** under **Settings → Branding & Login Security**.

See **[DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)** for 2-minute GitHub Pages hosting and Multi-Supervisor Sync setup.
