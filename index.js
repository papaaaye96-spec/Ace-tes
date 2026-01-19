require('dotenv').config(); // Load environment variables from .env
const fs = require('fs');
const path = require('path');
const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const nodemailer = require('nodemailer');
const bcrypt = require('bcryptjs');
const Razorpay = require('razorpay');
const crypto = require('crypto');
const axios = require('axios');
const sqlite3 = require('sqlite3').verbose();
const SQLiteStore = require('connect-sqlite3')(session); // For persistent sessions
const app = express();

app.use(express.static('public'));

// ✅ ADD THIS NEW LINE FOR THE ORIGINAL IMAGES
app.use('/images-set-1', express.static(path.join(__dirname, 'good_img_1')));

app.use('/images-set-2', express.static(path.join(__dirname, 'good_img_2')));
app.use('/images-set-3', express.static(path.join(__dirname, 'good_img_3')));
app.use('/images-set-4', express.static(path.join(__dirname, 'good_img_4')));
app.use('/images-set-5', express.static(path.join(__dirname, 'good_img_5')));
// Serve company logos
app.use('/company_logos', express.static(path.join(__dirname, 'company_logos')));
// ==================== 1. DATABASE SETUP ====================
// Ensure image directory exists
// const imageDir = path.join(__dirname, 'public', 'problem-images');
// if (!fs.existsSync(imageDir)) {
//     fs.mkdirSync(imageDir, { recursive: true });
//     console.log('✅ Created directory: public/problem-images');
// }

// Connect to SQLite
// ... existing db connection code ...
const dbPath = path.join(__dirname, process.env.DATABASE_PATH || 'final_data.db');
const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE, (err) => {
    if (err) {
        console.error('❌ CRITICAL: Could not connect to data.db', err.message);
    } else {
        console.log('--- SQLITE CONNECTED ---');

        // 👇 ADD THIS BLOCK TO UPDATE YOUR TABLE
        db.run("ALTER TABLE users ADD COLUMN active_session_id TEXT", (err) => {
            if (err && err.message.includes("duplicate column")) {
                // Column already exists, do nothing
            } else if (err) {
                console.error("Error adding column:", err);
            } else {
                console.log("✅ Added 'active_session_id' column to users table.");
            }
        });

        // Task 1: Initialize Guest User at startup
        db.get("SELECT id FROM users WHERE email = ?", ['guest@acetest.com'], (err, row) => {
            if (!row) {
                // Guest user doesn't exist, create it
                const hashedPassword = bcrypt.hashSync(crypto.randomBytes(16).toString('hex'), 10);
                db.run(
                    "INSERT INTO users (email, password, is_premium) VALUES (?, ?, ?)",
                    ['guest@acetest.com', hashedPassword, 0],
                    function(err) {
                        if (err) {
                            console.error('Error creating guest user:', err);
                        } else {
                            console.log('✅ Guest user (guest@acetest.com) created successfully');
                        }
                    }
                );
            } else {
                console.log('✅ Guest user already exists');
            }
        });
    }
});

// ==================== 2. CONFIGURATION ====================
// Use environment variables for production security
const RAZORPAY_KEY_ID = process.env.RAZORPAY_KEY_ID || 'rzp_live_S5hWNjR0jvY7Es';
const RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || 'ni6GogFO0P8NPxU2LOtqwSbg';

const razorpay = new Razorpay({
    key_id: RAZORPAY_KEY_ID,
    key_secret: RAZORPAY_KEY_SECRET
});

const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
        user: process.env.EMAIL_USER || 'prayashksahu03@gmail.com',
        pass: process.env.EMAIL_PASS || 'ywzg gdct yesd sont'
    }
});
// Middleware to enforce single device login


// Apply this middleware to the app

// ==================== 3. MIDDLEWARE ====================
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));
// Find this line in your server.js

// ================================================================
const enforceSingleDevice = (req, res, next) => {
    // 1. If user is not logged in, skip this check
    if (!req.session || !req.session.userId) {
        return next();
    }

    // Task 2: Skip single device enforcement for guest users
    if (req.session.isGuest) {
        return next();
    }

    // 2. Check the database for the currently allowed session ID
    db.get("SELECT active_session_id FROM users WHERE id = ?", [req.session.userId], (err, row) => {
        if (err) {
            console.error("Session Check Error:", err);
            return next();
        }

        // 3. LOGIC: 
        // If the session ID in the browser (req.sessionID) 
        // does NOT match the one in the DB (row.active_session_id),
        // it means someone else logged in after this user.
        if (row && row.active_session_id && row.active_session_id !== req.sessionID) {

            console.log(`🚫 Kicking out user ${req.session.userId} (Old Session)`);

            // Destroy this old session
            req.session.destroy((err) => {
                // Clear the cookie so the browser knows it's over
                res.clearCookie('connect.sid');
                // Redirect to login with a specific error message
                return res.redirect('/register-page?error=logged_in_elsewhere');
            });
        } else {
            // IDs match, proceed as normal
            next();
        }
    });
};
// ✅ PRODUCTION SETTING: Persistent Session Storage
// This saves sessions in a 'sessions.db' file instead of your server's RAM
app.use(session({
    store: new SQLiteStore({
        db: process.env.SESSION_DB_PATH || 'sessions.db',
        dir: __dirname,
        concurrentDB: true
    }),
    secret: process.env.SESSION_SECRET || 'ace-test-secret-key',
    resave: false,
    saveUninitialized: false, // Don't create sessions until something is stored
    cookie: {
        secure: false, // Set to true if using HTTPS/SSL later
        maxAge: 7 * 24 * 60 * 60 * 1000 // Logins last for 1 week
    }
}));
app.use(enforceSingleDevice);
// ==================== UNIFIED STYLES - EDITORIAL AESTHETIC ====================
const headLinks = `
    <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css">
    <style>
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Georgia:wght@400;700&display=swap');
        
        :root {
            --text-black: #1a1a1a;
            --text-gray: #4a4a4a;
            --text-light-gray: #666;
            --text-lighter-gray: #999;
            --text-lightest-gray: #aaa;
            --border-light: #e5e5e5;
            --border-lighter: #f0f0f0;
            --bg-white: #ffffff;
            --bg-light: #fafafa;
        }
        
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        html {
            scroll-behavior: smooth;
        }
        
        body {
            background: var(--bg-white);
            color: var(--text-black);
            font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
            line-height: 1.7;
            font-size: 1.125rem;
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
        }
        
        /* TOPBAR - MINIMAL HEADER */
        .top-bar {
            background: var(--bg-white);
            border-bottom: 1px solid var(--border-light);
            padding: 0 40px;
            position: sticky;
            top: 0;
            z-index: 100;
            height: 60px;
            display: flex;
            align-items: center;
        }
        
        .top-bar-content {
            display: flex;
            justify-content: space-between;
            align-items: center;
            width: 100%;
            max-width: 1200px;
            margin: 0 auto;
            height: 100%;
        }
        
        .top-bar h4 {
            font-size: 1.25rem;
            font-weight: 600;
            color: var(--text-black);
            letter-spacing: -0.3px;
            margin: 0;
        }
        
        .top-bar-actions {
            display: flex;
            align-items: center;
            gap: 24px;
        }
        
        .logout-link {
            color: var(--text-gray);
            text-decoration: none;
            font-weight: 400;
            font-size: 0.95rem;
            padding: 8px 12px;
            transition: color 0.2s ease;
            display: flex;
            align-items: center;
            gap: 8px;
        }
        
        .logout-link:hover {
            color: var(--text-black);
        }
        
        /* MAIN CONTENT - EDITORIAL LAYOUT */
        .main-content {
            width: 100%;
            max-width: 1200px;
            margin: 0 auto;
            padding: 80px 40px;
            min-height: calc(100vh - 60px);
        }
        
        .editorial-content {
            max-width: 680px;
            margin: 0 auto;
        }
        
        /* TYPOGRAPHY HIERARCHY */
        h1 {
            font-size: 2.5rem;
            font-weight: 700;
            color: var(--text-black);
            line-height: 1.2;
            margin-bottom: 24px;
            letter-spacing: -0.5px;
        }
        
        h2 {
            font-size: 2rem;
            font-weight: 700;
            color: var(--text-black);
            line-height: 1.3;
            margin-bottom: 20px;
            letter-spacing: -0.3px;
        }
        
        h3 {
            font-size: 1.5rem;
            font-weight: 600;
            color: var(--text-black);
            line-height: 1.4;
            margin-bottom: 16px;
        }
        
        h4, h5, h6 {
            font-size: 1.25rem;
            font-weight: 600;
            color: var(--text-black);
            line-height: 1.5;
            margin-bottom: 12px;
        }
        
        p {
            font-size: 1.125rem;
            line-height: 1.8;
            color: var(--text-gray);
            margin-bottom: 24px;
        }
        
        /* SEARCH BAR */
        .search-container {
            max-width: 600px;
            margin: 0 auto 60px;
        }
        
        .search-input {
            width: 100%;
            padding: 16px 20px;
            border: 1px solid var(--border-light);
            background: var(--bg-white);
            font-size: 1rem;
            font-family: 'Inter', sans-serif;
            color: var(--text-black);
            transition: border-color 0.2s ease;
        }
        
        .search-input:focus {
            outline: none;
            border-color: var(--text-black);
        }
        
        .search-input::placeholder {
            color: var(--text-lighter-gray);
        }
        
        /* COMPANY CARDS - MINIMAL GRID */
        .company-grid {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
            gap: 32px;
            margin-top: 40px;
        }
        
        .company-card {
            background: var(--bg-white);
            border: 1px solid var(--border-light);
            padding: 32px 24px;
            text-decoration: none;
            color: inherit;
            transition: border-color 0.2s ease;
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
        }
        
        .company-card:hover {
            border-color: var(--text-black);
        }
        
        .company-logo-img {
            width: 80px;
            height: 80px;
            object-fit: contain;
            margin-bottom: 20px;
        }
        
        .company-card-name {
            font-size: 1.125rem;
            font-weight: 600;
            color: var(--text-black);
            margin-bottom: 8px;
        }
        
        .company-card-meta {
            font-size: 0.875rem;
            color: var(--text-light-gray);
            margin-top: 8px;
        }
        
        /* COMPANY NAME CARDS */
        .company-name-list {
            display: grid;
            grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
            gap: 24px;
            margin-top: 40px;
        }
        
        .company-name-card {
            background: var(--bg-white);
            border: 1px solid var(--border-light);
            padding: 24px;
            text-decoration: none;
            color: inherit;
            transition: border-color 0.2s ease;
        }
        
        .company-name-card:hover {
            border-color: var(--text-black);
        }
        
        .company-name-card h3 {
            margin: 0;
            font-size: 1.25rem;
        }
        
        /* QUESTION LIST - VERTICAL RECTANGLES */
        .question-list {
            margin-top: 40px;
        }
        
        .question-item {
            background: var(--bg-white);
            border: 1px solid var(--border-light);
            border-bottom: none;
            padding: 24px;
            text-decoration: none;
            color: inherit;
            display: block;
            transition: background-color 0.2s ease;
        }
        
        .question-item:last-child {
            border-bottom: 1px solid var(--border-light);
        }
        
        .question-item:hover {
            background: var(--bg-light);
        }
        
        .question-item-title {
            font-size: 1.125rem;
            font-weight: 500;
            color: var(--text-black);
            line-height: 1.6;
        }
        
        /* PROBLEM VIEW - EDITORIAL STYLE */
        .problem-container {
            margin-top: 60px;
        }
        
        .image-gallery {
            display: flex;
            overflow-x: auto;
            gap: 20px;
            padding: 20px 0;
            margin-bottom: 60px;
            scroll-behavior: smooth;
            -webkit-overflow-scrolling: touch;
        }
        
        .image-gallery::-webkit-scrollbar {
            height: 8px;
        }
        
        .image-gallery::-webkit-scrollbar-track {
            background: var(--bg-light);
        }
        
        .image-gallery::-webkit-scrollbar-thumb {
            background: var(--border-light);
            border-radius: 4px;
        }
        
        .image-gallery::-webkit-scrollbar-thumb:hover {
            background: var(--text-light-gray);
        }
        
        .problem-image {
            flex-shrink: 0;
            max-height: 500px;
            border: 1px solid var(--border-light);
        }
        
        .problem-text {
            color: var(--text-gray);
            line-height: 1.8;
        }
        
        .problem-text h1,
        .problem-text h2,
        .problem-text h3,
        .problem-text h4,
        .problem-text h5,
        .problem-text h6 {
            color: var(--text-black);
            margin-top: 40px;
            margin-bottom: 16px;
        }
        
        .problem-text p {
            margin-bottom: 24px;
        }
        
        .problem-text code {
            background: var(--bg-light);
            padding: 2px 6px;
            border-radius: 3px;
            font-family: 'JetBrains Mono', 'Courier New', monospace;
            font-size: 0.9em;
            color: var(--text-black);
        }
        
        .problem-text pre {
            background: var(--bg-light);
            border: 1px solid var(--border-light);
            padding: 20px;
            overflow-x: auto;
            margin: 24px 0;
            font-family: 'JetBrains Mono', 'Courier New', monospace;
            font-size: 0.9rem;
            line-height: 1.6;
            color: var(--text-black);
        }
        
        .problem-text pre code {
            background: none;
            padding: 0;
        }
        
        /* BREADCRUMBS */
        .breadcrumb {
            display: flex;
            gap: 8px;
            margin-bottom: 40px;
            font-size: 0.875rem;
            color: var(--text-light-gray);
        }
        
        .breadcrumb a {
            color: var(--text-light-gray);
            text-decoration: none;
        }
        
        .breadcrumb a:hover {
            color: var(--text-black);
        }
        
        .breadcrumb-separator {
            color: var(--text-lighter-gray);
        }
        
        /* RESPONSIVE */
        @media (max-width: 768px) {
            .main-content {
                padding: 60px 20px;
            }
            
            h1 {
                font-size: 2rem;
            }
            
            h2 {
                font-size: 1.75rem;
            }
            
            .company-grid,
            .company-name-list {
                grid-template-columns: 1fr;
            }
            
            .top-bar {
                padding: 0 20px;
            }
        }
        
        /* ACCESSIBILITY */
        :focus-visible {
            outline: 2px solid var(--text-black);
            outline-offset: 2px;
        }
        
        button:focus-visible,
        a:focus-visible {
            outline: 2px solid var(--text-black);
            outline-offset: 2px;
        }
    </style>
`;

// Footer template
const footerTemplate = `
    <!-- Footer -->
    <footer style="background: #000000; border-top: 1px solid #333333; padding: 40px 0; margin-top: 80px;">
        <div class="container text-center">
            <p style="color: #ffffff; margin: 0; font-size: 1rem;">
                Made with <span style="color: #ef4444;">❤️</span> trusted by thousands of students
            </p>
            <p style="color: #999999; margin-top: 10px; font-size: 0.9rem;">
                © 2025 OA. All rights reserved.
            </p>
        </div>
    </footer>
`;

// ==================== HELPER FUNCTIONS ====================

// Helper function to get logo file for a company
function getCompanyLogo(companyTag) {
    // Company tags are already normalized, just add .png extension
    // They match the logo filenames (case-insensitive)
    return `/company_logos/${companyTag}.png`;
}

// Helper to get a nice display name for companies
function formatCompanyName(rawName) {
    // Remove extra whitespace and format nicely
    return rawName.trim();
}

// extractCompanyInfo function removed - using database columns directly

function getSidebar(activePage, userEmail) {
    // Task 3: Guest user shows Login button instead of Logout
    const isGuest = userEmail === 'guest@acetest.com';
    const authButton = isGuest 
        ? `<a href="/" class="logout-link" title="Login">
                    <i class="fa-solid fa-sign-in-alt"></i>
                </a>`
        : `<a href="/logout" class="logout-link" title="Logout">
                    <i class="fa-solid fa-right-from-bracket"></i>
                </a>`;
    
    return `
    <div class="top-bar">
        <div class="top-bar-content">
            <h4><a href="/dashboard" style="text-decoration: none; color: inherit;">OA</a></h4>
            <div class="top-bar-actions">
                <a href="/people" class="logout-link" title="Community">
                    <i class="fa-solid fa-users"></i>
                </a>
                <a href="/my-profile" class="logout-link" title="Profile">
                    <i class="fa-solid fa-user-circle"></i>
                </a>
                ${authButton}
            </div>
        </div>
    </div>
    `;
}

async function getDailyChallenge() {
    const questions = await Question.find();
    if (questions.length === 0) return null;
    const dayOfYear = Math.floor((new Date() - new Date(new Date().getFullYear(), 0, 0)) / 86400000);
    return questions[dayOfYear % questions.length];
}

async function sendOTPEmail(targetEmail, otp) {
    const mailOptions = {
        from: '"OA Support" <prayashksahu03@gmail.com>',
        to: targetEmail,
        subject: 'Your OA Verification Code',
        text: `Your OTP is: ${otp}.`
    };
    try { await transporter.sendMail(mailOptions); } catch (e) { console.log(e); }
}

function formatProblem(textContent) {
    if (!textContent) return { body: "", code: "" };

    const codeRegex = /(\/\*\*[\s\S]*?\}\s*$)|(Function Signature:[\s\S]*?\}\s*$)/i;
    const match = textContent.match(codeRegex);

    let bodyText = textContent;
    let codeSection = "";

    if (match) {
        codeSection = match[0];
        bodyText = textContent.replace(codeSection, "");
    }

    const cleanedLines = bodyText.split('\n').filter(line => {
        const isUrl = line.trim().startsWith('http') || line.trim().startsWith('www');
        return !isUrl && line.trim() !== "";
    });

    const formattedBody = cleanedLines.map(line => {
        const trimmed = line.trim();
        const headers = ["Example", "Constraints", "Input", "Output", "Sample Case", "Explanation", "Note:"];

        for (let h of headers) {
            if (trimmed.toLowerCase().startsWith(h.toLowerCase())) {
                return `<h5 class="fw-bold text-dark mt-4 mb-2" style="border-left: 4px solid #2563eb; padding-left: 10px;">${trimmed}</h5>`;
            }
        }

        if (trimmed.includes('=') || trimmed.includes(':') || /^\d+$/.test(trimmed)) {
            return `<div class="bg-light p-3 font-monospace mb-2 rounded border" style="font-size: 0.9rem; color: #1e293b;">${trimmed}</div>`;
        }

        return `<p class="mb-3 text-secondary" style="line-height: 1.7; font-size: 1.05rem;">${trimmed}</p>`;
    }).join('');

    return { body: formattedBody, code: codeSection };
}

// Helper function to escape HTML
function escapeHtml(text) {
    const map = {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#039;'
    };
    return text.replace(/[&<>"']/g, m => map[m]);
}

// Enhanced problem formatter with company extraction
// Format problem text in editorial style (black/gray only)
function formatProblemEditorial(problemText) {
    if (!problemText) return '';

    const lines = problemText.split('\n');
    let formatted = '';
    let inCodeBlock = false;
    let codeContent = '';

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();

        // Handle code blocks
        if (trimmed.startsWith('```')) {
            if (inCodeBlock) {
                // End code block
                formatted += `<pre><code>${escapeHtml(codeContent.trim())}</code></pre>`;
                codeContent = '';
                inCodeBlock = false;
            } else {
                // Start code block
                inCodeBlock = true;
            }
            continue;
        }

        if (inCodeBlock) {
            codeContent += line + '\n';
            continue;
        }

        // Skip empty lines
        if (!trimmed) {
            formatted += '<br>';
            continue;
        }

        // Format headings
        if (/^(Example|Input|Output|Constraints|Follow-up|Note|Explanation|Problem Description|Problem Statement|Function Description|Input Format|Output Format|Sample Case|Sample Input|Sample Output):/i.test(trimmed)) {
            formatted += `<h3>${escapeHtml(trimmed)}</h3>`;
        }
        // Format code-like content (with = or : or numbers)
        else if (trimmed.includes('=') || trimmed.includes(':') || /^\d+/.test(trimmed)) {
            formatted += `<pre class="code-inline">${escapeHtml(trimmed)}</pre>`;
        }
        // Regular paragraphs
        else {
            formatted += `<p>${escapeHtml(trimmed)}</p>`;
        }
    }

    // Handle unclosed code block
    if (inCodeBlock && codeContent) {
        formatted += `<pre><code>${escapeHtml(codeContent.trim())}</code></pre>`;
    }

    return formatted;
}

function formatOAContent(text) {
    if (!text) return "";

    const keywords = [
        "Problem Description", "Problem Statement", "Function Description", "Constraints",
        "Input Format", "Output Format", "Sample Case", "Sample Input",
        "Sample Output", "Explanation", "Example", "Example 1", "Example 2"
    ];

    let formatted = text;
    keywords.forEach(key => {
        const regex = new RegExp(`(${key})`, 'g');
        formatted = formatted.replace(regex, `<h5 class="section-header mt-4 mb-3" style="font-weight: 800; border-left: 4px solid #2563eb; padding-left: 12px;">${key}</h5>`);
    });

    formatted = formatted.replace(/(\d+\^[\d]+)/g, '<code>$1</code>');
    formatted = formatted.replace(/\n/g, '<br>');
    return formatted;
}

// ==================== IMAGE SYNC FUNCTION ====================
// The folder where your cleaned-up images are currently stored
const SOURCE_IMAGES_DIR = 'C:\\Users\\PRAYASH\\my-website\\images';

async function downloadImages() {
    console.log("--- STARTING LOCAL IMAGE SYNC ---");

    // 1. Ensure the destination folder exists (public/problem-images)
    const destDir = path.join(__dirname, 'public', 'problem-images');
    if (!fs.existsSync(destDir)) {
        fs.mkdirSync(destDir, { recursive: true });
    }

    // 2. Query Database: We look at 'image_path' to find the file name
    db.all("SELECT id, image_path, page_id FROM images", async (err, rows) => {
        if (err) return console.error("DB Error:", err);

        console.log(`🔍 Scanned ${rows.length} database records. Syncing from local folder...`);

        let successCount = 0;
        let missingCount = 0;

        for (const row of rows) {
            if (!row.image_path) continue;

            try {
                // A. IDENTIFY THE SOURCE FILE
                // The DB might have "images\page_10_img_1.png" -> We extract "page_10_img_1.png"
                const originalFileName = row.image_path.split(/[/\\]/).pop();
                const sourceFullPath = path.join(SOURCE_IMAGES_DIR, originalFileName);

                // B. IDENTIFY THE TARGET FILE (Standard Naming Convention)
                // We ensure the extension matches the original file
                const extension = path.extname(originalFileName) || '.png';
                const targetFilename = `img_${row.page_id}_${row.id}${extension}`;
                const targetFullPath = path.join(destDir, targetFilename);

                // C. PERFORM THE COPY
                if (fs.existsSync(sourceFullPath)) {
                    // We use copyFileSync for speed and simplicity
                    fs.copyFileSync(sourceFullPath, targetFullPath);
                    successCount++;
                } else {
                    // File is in DB but not in your folder (The ones you deleted)
                    missingCount++;
                }

            } catch (e) {
                console.error(`❌ Error on ID ${row.id}: ${e.message}`);
            }
        }

        console.log("--- SYNC COMPLETE ---");
        console.log(`✅ Images Copied: ${successCount}`);
        console.log(`🗑️  Images Skipped (Deleted/Missing): ${missingCount}`);
    });
}

// downloadImages();

// ==================== AUTH ROUTES ====================

app.post('/register', async (req, res) => {
    try {
        const { email, password, confirmPassword, mobile, fullName, college, yearOfStudy, github, linkedin, instagram } = req.body;
        const isJsonRequest = req.headers['content-type']?.includes('application/json');

        // 1. Validate passwords match
        if (password !== confirmPassword) {
            if (isJsonRequest) {
                return res.status(400).json({ success: false, error: "Passwords do not match!" });
            }
            return res.send("Passwords do not match!");
        }

        // 2. Check if email already exists in SQLite
        db.get("SELECT email FROM users WHERE email = ?", [email], async (err, existingUser) => {
            if (err) {
                console.error(err);
                if (isJsonRequest) {
                    return res.status(500).json({ success: false, error: "Database error during registration." });
                }
                return res.send("Database error during registration.");
            }

            if (existingUser) {
                if (isJsonRequest) {
                    return res.status(400).json({ success: false, error: "Email already registered!" });
                }
                return res.send("Email already registered! <a href='/'>Login here</a>");
            }

            // 3. Hash password
            const hashedPassword = await bcrypt.hash(password, 10);

            // 4. Insert new user into SQLite
            // We store socials as individual columns for better performance in SQLite
            const sql = `INSERT INTO users (
                email, password, mobile, fullName, college, yearOfStudy, github, linkedin, instagram
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`;

            const params = [
                email,
                hashedPassword,
                mobile,
                fullName,
                college,
                yearOfStudy,
                github || "",
                linkedin || "",
                instagram || ""
            ];

            db.run(sql, params, function (err) {
                if (err) {
                    console.error("Insert Error:", err.message);
                    if (isJsonRequest) {
                        return res.status(500).json({ success: false, error: "Error during registration. Check if all table columns exist." });
                    }
                    return res.send("Error during registration. Check if all table columns exist.");
                }

                // Set session for the user
                req.session.userEmail = email;
                req.session.userId = this.lastID;

                // 5. Success Response
                if (isJsonRequest) {
                    return res.json({ success: true, message: "Registration successful!" });
                }

                res.send(`
                    <html>
                    <head>
                        <link href="https://cdn.jsdelivr.net/npm/bootstrap@5.3.0/dist/css/bootstrap.min.css" rel="stylesheet">
                        <style>
                            body { display: flex; align-items: center; justify-content: center; min-height: 100vh; background: #f8fafc; }
                            .success-box { background: white; padding: 40px; border-radius: 16px; text-align: center; max-width: 500px; box-shadow: 0 4px 12px rgba(0,0,0,0.05); }
                            .success-icon { font-size: 3rem; color: #10b981; margin-bottom: 20px; }
                        </style>
                    </head>
                    <body>
                        <div class="success-box">
                            <div class="success-icon">✅</div>
                            <h2 class="fw-bold mb-3">Registration Successful!</h2>
                            <p class="text-muted mb-4">Your account has been created. Redirecting to login...</p>
                            <a href="/" class="btn btn-primary">Login Now</a>
                        </div>
                        <script>
                            setTimeout(() => window.location.href = '/', 3000);
                        </script>
                    </body>
                    </html>
                `);
            });
        });
    } catch (error) {
        console.error(error);
        res.send("Error during registration. Please try again.");
    }
});

app.post('/login', (req, res) => {
    const { email, password } = req.body;

    // 1. Fetch user
    db.get("SELECT * FROM users WHERE email = ?", [email], async (err, user) => {
        if (err) {
            console.error(err);
            return res.status(500).send("Database error.");
        }

        // 2. Verify Credentials
        if (user && await bcrypt.compare(password, user.password)) {

            // SECURITY: Regenerate session to prevent fixation attacks
            req.session.regenerate(async (err) => {
                if (err) return res.status(500).send("Session error.");

                // 3. Generate OTP
                const otp = Math.floor(100000 + Math.random() * 900000).toString();
                const otpExpiry = Date.now() + 10 * 60 * 1000;

                // 4. Save OTP to DB
                const updateSql = "UPDATE users SET otp = ?, otp_expiry = ? WHERE email = ?";
                db.run(updateSql, [otp, otpExpiry, email], (updateErr) => {
                    if (updateErr) {
                        console.error(updateErr);
                        return res.status(500).send("Error saving OTP.");
                    }

                    // 5. Send Email
                    const mailOptions = {
                        from: 'prayashksahu03@gmail.com',
                        to: user.email,
                        subject: 'Your Login OTP',
                        text: `Hello ${user.fullName || 'User'},\n\nYour login OTP is: ${otp}\nValid for 10 minutes.`
                    };

                    transporter.sendMail(mailOptions, (error, info) => {
                        if (error) {
                            console.error("Email Error:", error);
                            return res.send("Error sending email.");
                        }

                        // 6. Set Temp Session Vars (User is NOT logged in yet)
                        req.session.tempEmail = user.email;
                        req.session.tempMobile = user.mobile;

                        res.sendFile(path.join(__dirname, 'public/verify-otp.html'));
                    });
                });
            });
        } else {
            res.send("Invalid email or password.");
        }
    });
});

app.post('/verify-otp', (req, res) => {
    const { otp } = req.body;
    const email = req.session.tempEmail;

    if (!email) {
        return res.json({ success: false, message: 'Session expired. Please login again.' });
    }

    db.get("SELECT * FROM users WHERE email = ?", [email], (err, user) => {
        if (err || !user) {
            console.error(err);
            return res.json({ success: false, message: 'Database error. Please try again.' });
        }

        const currentTime = Date.now();
        if (user.otp === otp && currentTime < user.otp_expiry) {
            // 1. Set Session Data
            req.session.isLoggedIn = true;
            req.session.userEmail = user.email;
            req.session.userId = user.id;
            req.session.fullName = user.fullName;

            // Cleanup temp data
            delete req.session.tempEmail;
            delete req.session.tempMobile;

            // 2. Capture the Session ID for Single Device Lock
            const currentSessionID = req.sessionID;

            // 3. Update DB (Lock this session)
            const updateSql = "UPDATE users SET otp = NULL, otp_expiry = NULL, active_session_id = ? WHERE id = ?";

            db.run(updateSql, [currentSessionID, user.id], (updateErr) => {
                if (updateErr) console.error("DB Update Error:", updateErr);

                // 4. CRITICAL FIX: Force Save Session before Redirect
                // This ensures the server knows you are logged in before loading the dashboard
                req.session.save((err) => {
                    if (err) console.error("Session Save Error:", err);

                    // Return success response
                    res.json({ success: true, message: 'OTP verified successfully!' });
                });
            });

        } else {
            const message = currentTime >= user.otp_expiry ? "OTP has expired." : "Invalid OTP.";
            res.json({ success: false, message });
        }
    });
});

// ==================== LOGOUT ====================
app.get('/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) console.error("Session destroy error:", err);
        res.redirect('/');
    });
});

// ==================== TASK 2: GUEST ENTRY ROUTE ====================
app.get('/view-as-guest', (req, res) => {
    // Set guest user session without enforcing single device
    req.session.userEmail = 'guest@acetest.com';
    req.session.isGuest = true;
    req.session.save((err) => {
        if (err) {
            console.error('Session save error:', err);
            return res.status(500).send('Error starting guest session');
        }
        res.redirect('/dashboard');
    });
});

// ==================== DASHBOARD & QUESTIONS ====================

// ==================== LEVEL 0: DASHBOARD ====================


app.get('/dashboard', async (req, res) => {
    if (!req.session.userEmail) return res.redirect('/');

    // 1. Handle AJAX / JSON requests (Search & Pagination)
    if (req.xhr || req.headers.accept.indexOf('json') > -1) {
        const page = parseInt(req.query.page) || 1;
        const searchTerm = req.query.search || '';
        const limit = 20;
        const offset = (page - 1) * limit;

        let query = `SELECT company_tag, company_logos, date_added FROM pages WHERE company_tag IS NOT NULL`;
        let params = [];
        if (searchTerm) {
            query += ` AND company_tag LIKE ?`;
            params.push(`%${searchTerm}%`);
        }

        return db.all(query, params, (err, rows) => {
            if (err) return res.status(500).json({ error: 'Database error' });

            const companyMap = new Map();
            const sevenDaysAgo = new Date();
            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

            // Group by company_tag to get the latest entry per company
            rows.forEach(row => {
                const tag = row.company_tag;
                const rowDate = new Date(row.date_added);
                if (!companyMap.has(tag) || rowDate > companyMap.get(tag).dateObj) {
                    companyMap.set(tag, { ...row, dateObj: rowDate });
                }
            });

            const allSortedRows = Array.from(companyMap.values()).sort((a, b) => b.dateObj - a.dateObj);
            const totalItems = allSortedRows.length;
            const totalPages = Math.ceil(totalItems / limit);
            const paginatedRows = allSortedRows.slice(offset, offset + limit);

            return res.json({
                items: paginatedRows.map(row => ({
                    tag: row.company_tag,
                    logo: row.company_logos,
                    isNew: new Date(row.date_added) >= sevenDaysAgo,
                    lastUpdated: new Date(row.date_added).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
                })),
                totalPages,
                currentPage: page
            });
        });
    }

    // 2. Initial Page Load: Check Premium status then send HTML
    db.get("SELECT is_premium FROM users WHERE email = ?", [req.session.userEmail], (err, user) => {
        if (err) {
            console.error('User query error:', err);
            return res.status(500).send('Error loading user data');
        }

        const isPremium = user?.is_premium === 1;
        const isGuest = req.session.userEmail === 'guest@acetest.com';
        // Task 3: Redirect guest users to signup instead of premium page
        const upgradeLink = isGuest ? '/register-page' : '/premium';
        const upgradeButton = !isPremium ? `
            <div style="background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); border-radius: 16px; padding: 20px; margin-bottom: 30px; box-shadow: 0 4px 20px rgba(245, 158, 11, 0.3); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 15px;">
                <div style="flex: 1; min-width: 250px;">
                    <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 8px;">
                        <i class="fa-solid fa-crown" style="font-size: 1.5rem; color: white;"></i>
                        <h3 style="margin: 0; color: white; font-weight: 800; font-size: 1.3rem;">Upgrade to Premium</h3>
                    </div>
                    <p style="margin: 0; color: rgba(255,255,255,0.95); font-size: 0.95rem;">Unlock all questions and exclusive features</p>
                </div>
                <a href="${upgradeLink}" style="background: white; color: #f59e0b; padding: 12px 30px; border-radius: 10px; text-decoration: none; font-weight: 700; font-size: 1rem; transition: 0.2s; white-space: nowrap; box-shadow: 0 2px 10px rgba(0,0,0,0.1);">
                    <i class="fa-solid fa-lock-open me-2"></i>Upgrade Now
                </a>
            </div>
        ` : '';

        res.send(`
        <!DOCTYPE html>
        <html>
        <head>
            ${headLinks}
            <style>
                :root {
                    --bg-primary: #ffffff; --bg-secondary: #f8fafc;
                    --text-primary: #1e293b; --text-secondary: #64748b;
                    --border-color: #e5e7eb; --primary-color: #2563eb;
                }
                body { background-color: var(--bg-secondary); font-family: 'Inter', sans-serif; }
                
                .dashboard-container { max-width: 1200px; margin: 0 auto; padding: 20px; }
                
                .company-grid { 
                    display: grid; 
                    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); 
                    gap: 25px; 
                    padding: 20px 0; 
                }
                
                .company-wrapper { text-decoration: none; display: block; transition: 0.3s; }
                
                .company-logo-card {
                    width: 100%; aspect-ratio: 1 / 0.7; background: var(--bg-primary);
                    border-radius: 20px; display: flex; align-items: center; justify-content: center;
                    box-shadow: 0 4px 6px -1px rgba(0,0,0,0.1); border: 1px solid var(--border-color);
                    transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1); position: relative; overflow: hidden;
                }

                .company-wrapper:hover .company-logo-card { 
                    transform: translateY(-10px); 
                    box-shadow: 0 20px 25px -5px rgba(0,0,0,0.1); 
                    border-color: var(--primary-color);
                }

                .no-logo-bg {
                    background: linear-gradient(135deg, #ffffff 50%, #e5e7eb 50%) !important;
                }
                /* ANIMATED NEW BADGE */
                @keyframes badge-pulse {
                    0% { transform: scale(1); box-shadow: 0 0 0 0 rgba(37, 99, 235, 0.7); }
                    70% { transform: scale(1.05); box-shadow: 0 0 0 10px rgba(37, 99, 235, 0); }
                    100% { transform: scale(1); box-shadow: 0 0 0 0 rgba(37, 99, 235, 0); }
                }

                .badge-new {
                    position: absolute; top: 12px; left: 12px; background: var(--primary-color);
                    color: white; font-size: 9px; font-weight: 800; padding: 4px 10px;
                    border-radius: 50px; z-index: 10; letter-spacing: 0.5px;
                    animation: badge-pulse 2s infinite;
                    border: 1px solid rgba(255,255,255,0.2);
                }

                .company-logo-card img { max-width: 60%; max-height: 50%; object-fit: contain; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.05)); }
                .company-name { font-weight: 700; color: var(--text-primary); font-size: 1.1rem; margin-top: 12px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
                .company-meta { color: var(--text-secondary); font-size: 0.8rem; display: flex; align-items: center; gap: 5px; }

                /* SEARCH BAR */
                .search-container { position: relative; margin-bottom: 40px; }
                .search-input {
                    width: 100%; padding: 18px 25px 18px 55px; border-radius: 16px;
                    border: 1px solid var(--border-color); font-size: 1.1rem;
                    box-shadow: 0 2px 15px rgba(0,0,0,0.03); transition: 0.3s;
                }
                .search-input:focus { outline: none; border-color: var(--primary-color); box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.1); }
                .search-icon { position: absolute; left: 22px; top: 50%; transform: translateY(-50%); color: var(--text-secondary); font-size: 1.2rem; }

                /* PAGINATION SCROLLABLE & LIMITED */
                .pagination-wrapper {
                    margin: 40px 0; display: flex; justify-content: center;
                }
                .pagination-scroll {
                    display: flex; gap: 8px; padding: 10px;
                    overflow-x: auto; scrollbar-width: none; 
                    max-width: 100%; -webkit-overflow-scrolling: touch;
                    align-items: center;
                }
                .pagination-scroll::-webkit-scrollbar { display: none; }

                .page-btn { 
                    flex: 0 0 auto; min-width: 44px; height: 44px; border-radius: 12px; 
                    border: 1px solid var(--border-color); background: white; 
                    cursor: pointer; font-weight: 600; transition: 0.2s;
                    display: flex; align-items: center; justify-content: center;
                }
                .page-btn:hover:not(.active):not(.disabled) { background: #f1f5f9; border-color: var(--text-secondary); }
                .page-btn.active { background: var(--primary-color); color: white; border-color: var(--primary-color); box-shadow: 0 4px 10px rgba(37, 99, 235, 0.3); }
                .page-btn.disabled { opacity: 0.3; cursor: not-allowed; }
                .page-dots { color: var(--text-secondary); padding: 0 5px; font-weight: 800; }
            </style>
        </head>
        <body>
            ${getSidebar('dashboard', req.session.userEmail)}
            <div class="main-content">
                <div class="dashboard-container">
                    <header>
                        <h2 style="font-weight: 800; font-size: 2.2rem; color: #0f172a; margin-bottom: 8px;">Companies</h2>
                        <p style="color: var(--text-secondary); margin-bottom: 30px;">Explore technical screening questions from top tech firms.</p>
                    </header>

                    ${upgradeButton}

                    <div class="search-container">
                        <i class="fa-solid fa-magnifying-glass search-icon"></i>
                        <input type="text" id="liveSearch" class="search-input" placeholder="Search by company name..." autocomplete="off">
                    </div>
                    
                    <div class="company-grid" id="gridContainer"></div>
                    
                    <div class="pagination-wrapper">
                        <div id="paginationContainer" class="pagination-scroll"></div>
                    </div>
                </div>
            </div>

            <script>
                let currentSearch = '';
                let currentPage = 1;
                let searchTimeout;

                async function loadDashboard(page = 1, search = '') {
                    const grid = document.getElementById('gridContainer');
                    grid.style.opacity = '0.5'; 
                    
                    try {
                        const response = await fetch(\`/dashboard?page=\${page}&search=\${search}\`, {
                            headers: { 'Accept': 'application/json' }
                        });
                        const data = await response.json();
                        
                        grid.style.opacity = '1';
                        renderGrid(data.items);
                        renderPagination(data.totalPages, data.currentPage);
                    } catch (e) {
                        console.error("Load error", e);
                    }
                }

                function renderGrid(items) {
                    const container = document.getElementById('gridContainer');
                    if (items.length === 0) {
                        container.innerHTML = \`
                            <div style="grid-column: 1/-1; text-align: center; padding: 60px 0;">
                                <div style="font-size: 3rem; margin-bottom: 15px;">🔍</div>
                                <h4 style="color: var(--text-primary)">No companies found</h4>
                                <p style="color: var(--text-secondary)">Try adjusting your search criteria</p>
                            </div>\`;
                        return;
                    }
                    container.innerHTML = items.map(item => \`
                        <a href="/company/\${encodeURIComponent(item.tag)}" class="company-wrapper">
                            <div class="company-logo-card \${!item.logo ? 'no-logo-bg' : ''}">
                                \${item.isNew ? '<span class="badge-new">NEW</span>' : ''}
                                \${item.logo ? \`<img src="\${item.logo}" alt="\${item.tag}" onerror="this.parentElement.classList.add('no-logo-bg'); this.style.display='none';">\` : ''}
                            </div>
                            <div class="company-name">\${item.tag}</div>
                            <div class="company-meta">
                                <i class="fa-regular fa-calendar-check" style="font-size: 0.7rem"></i>
                                Updated \${item.lastUpdated}
                            </div>
                        </a>
                    \`).join('');
                }

                function renderPagination(total, current) {
                    const container = document.getElementById('paginationContainer');
                    if (total <= 1) { container.innerHTML = ''; return; }
                    
                    let html = '';
                    
                    // Left Arrow
                    html += \`<button class="page-btn \${current === 1 ? 'disabled' : ''}" \${current === 1 ? 'disabled' : ''} onclick="changePage(\${current - 1})">
                                <i class="fa-solid fa-chevron-left"></i>
                             </button>\`;

                    // Sliding Window Logic
                    let startPage = Math.max(1, current - 2);
                    let endPage = Math.min(total, startPage + 4);
                    
                    if (endPage - startPage < 4) {
                        startPage = Math.max(1, endPage - 4);
                    }

                    // First page if window starts later
                    if (startPage > 1) {
                        html += \`<button class="page-btn" onclick="changePage(1)">1</button>\`;
                        if (startPage > 2) html += \`<span class="page-dots">...</span>\`;
                    }

                    // Page numbers
                    for (let i = startPage; i <= endPage; i++) {
                        html += \`<button class="page-btn \${i === current ? 'active' : ''}" onclick="changePage(\${i})">\${i}</button>\`;
                    }

                    // Last page if window ends earlier
                    if (endPage < total) {
                        if (endPage < total - 1) html += \`<span class="page-dots">...</span>\`;
                        html += \`<button class="page-btn" onclick="changePage(\${total})">\${total}</button>\`;
                    }

                    // Right Arrow
                    html += \`<button class="page-btn \${current === total ? 'disabled' : ''}" \${current === total ? 'disabled' : ''} onclick="changePage(\${current + 1})">
                                <i class="fa-solid fa-chevron-right"></i>
                             </button>\`;

                    container.innerHTML = html;
                }

                function changePage(p) {
                    currentPage = p;
                    loadDashboard(p, currentSearch);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                }

                document.getElementById('liveSearch').addEventListener('input', (e) => {
                    clearTimeout(searchTimeout);
                    currentSearch = e.target.value;
                    searchTimeout = setTimeout(() => {
                        currentPage = 1;
                        loadDashboard(1, currentSearch);
                    }, 300);
                });

                // Initial trigger
                loadDashboard();
            </script>
            ${footerTemplate}
        </body>
        </html>
    `);
    });
});
// ==================== LEVEL 1: COMPANY NAMES ====================

app.get('/company/:tag', (req, res) => {
    const companyTag = decodeURIComponent(req.params.tag);
    const email = req.session.userEmail;

    if (!email) return res.redirect('/');

    // We fetch both the distinct names AND all logos for this tag to build the background
    db.all(`
        SELECT company_name, company_logos 
        FROM pages 
        WHERE company_tag = ? AND company_name IS NOT NULL
    `, [companyTag], (err, allRows) => {
        if (err) {
            console.error('Company names query error:', err);
            return res.status(500).send('Error loading company names');
        }

        if (!allRows || allRows.length === 0) {
            return res.status(404).send('No data found');
        }

        // 1. Prepare Background Image Grid (unique logos)
        const uniqueLogos = [...new Set(allRows.map(r => r.company_logos).filter(l => l))];
        const bgGridHtml = Array(40).fill(0).map(() => {
            const logo = uniqueLogos[Math.floor(Math.random() * uniqueLogos.length)];
            return `<img src="${logo}" class="bg-grid-item">`;
        }).join('');

        // 2. Prepare Distinct Company Name Cards
        const distinctNames = [...new Set(allRows.map(r => r.company_name))].sort();
        const companyNameCards = distinctNames.map(name => {
            return `
                <a href="/company/${encodeURIComponent(companyTag)}/${encodeURIComponent(name)}" class="glass-company-card">
                    <div class="card-content">
                        <h3>${name}</h3>
                        <span class="view-details">View Resources <i class="fa-solid fa-arrow-right"></i></span>
                    </div>
                </a>
            `;
        }).join('');

        res.send(`
            <!DOCTYPE html>
            <html>
            <head>
                ${headLinks}
                <style>
                    :root {
                        --primary-blue: #2563eb;
                        --glass-bg: rgba(255, 255, 255, 0.7);
                        --card-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.15);
                    }

                    body { 
                        margin: 0; 
                        overflow-x: hidden; 
                        background: #f1f5f9; 
                        font-family: 'Inter', sans-serif;
                    }

                    /* 1. THE BLURRED LOGO BACKGROUND */
                    .background-container {
                        position: fixed;
                        top: 0; left: 0; width: 100vw; height: 100vh;
                        display: grid;
                        grid-template-columns: repeat(8, 1fr);
                        gap: 20px;
                        padding: 20px;
                        z-index: -2;
                        opacity: 0.75;
                    }
                    .bg-grid-item {
                        width: 100%; aspect-ratio: 1; object-fit: contain;
                        filter: grayscale(100%);
                    }
                    .blur-overlay {
                        position: fixed;
                        top: 0; left: 0; width: 100vw; height: 100vh;
                        background: rgba(248, 250, 252, 0.85);
                        backdrop-filter: blur(8px); /* This separates the BG from the cards */
                        z-index: -1;
                    }

                    /* 2. LAYOUT */
                    .main-content { padding: 40px; position: relative; z-index: 1; }
                    
                    .breadcrumb { margin-bottom: 20px; color: #64748b; font-size: 0.9rem; }
                    .breadcrumb a { color: var(--primary-blue); text-decoration: none; font-weight: 600; }

                    h1 { font-weight: 800; font-size: 2.5rem; margin-bottom: 40px; color: #1e293b; }

                    /* 3. THE CARDS */
                    .company-name-list {
                        display: grid;
                        grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
                        gap: 25px;
                    }

                    .glass-company-card {
                        position: relative;
                        height: 160px;
                        text-decoration: none;
                        border-radius: 20px;
                        overflow: hidden;
                        display: flex;
                        align-items: flex-end;
                        padding: 25px;
                        transition: all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
                        border: 1px solid rgba(255, 255, 255, 0.4);
                        box-shadow: var(--card-shadow);
                        
                        /* THE DIAGONAL BACKGROUND */
                        background: linear-gradient(135deg, #ffffff 50%, #e2e8f0 50%);
                    }

                    .glass-company-card:hover {
                        transform: scale(1.05);
                        box-shadow: 0 15px 45px rgba(37, 99, 235, 0.2);
                        background: linear-gradient(135deg,rgb(12, 12, 12) 45%, var(--primary-blue) 45%);
                    }

                    .card-content { position: relative; z-index: 2; width: 100%; }

                    .card-content h3 {
                        margin: 0;
                        font-size: 1.4rem;
                        font-weight: 800;
                        color: #1e293b;
                        transition: color 0.3s;
                    }

                    .view-details {
                        font-size: 0.85rem;
                        font-weight: 600;
                        color: var(--primary-blue);
                        display: block;
                        margin-top: 8px;
                        transition: color 0.3s;
                    }

                    /* TEXT COLOR CHANGE ON HOVER */
                    .glass-company-card:hover h3 { color: #ffffff; }
                    .glass-company-card:hover .view-details { color: rgba(255,255,255,0.8); }

                </style>
            </head>
            <body>
                <div class="background-container">${bgGridHtml}</div>
                <div class="blur-overlay"></div>

                ${getSidebar('dashboard', email)}
                
                <div class="main-content">
                    <div class="editorial-content">
                        <div class="breadcrumb">
                            <a href="/dashboard">Dashboard</a>
                            <span style="margin: 0 10px;">/</span>
                            <span>${companyTag}</span>
                        </div>
                        
                        <h1>${companyTag}</h1>
                        
                        <div class="company-name-list">
                            ${companyNameCards}
                        </div>
                    </div>
                </div>
                ${footerTemplate}
            </body>
            </html>
        `);
    });
});
// ==================== LEVEL 2: QUESTIONS LIST ====================

app.get('/company/:tag/:companyName', (req, res) => {
    const companyTag = decodeURIComponent(req.params.tag);
    const companyName = decodeURIComponent(req.params.companyName);
    const email = req.session.userEmail;

    if (!email) return res.redirect('/');

    // Check user's premium status
    db.get("SELECT is_premium FROM users WHERE email = ?", [email], (err, user) => {
        if (err) {
            console.error('User query error:', err);
            return res.status(500).send('Error loading user data');
        }

        const isPremium = user?.is_premium === 1;

        db.all(`
            SELECT id, question_name, company_logos 
            FROM pages 
            WHERE company_tag = ? AND company_name = ?
            ORDER BY id ASC
        `, [companyTag, companyName], (err, rows) => {
            if (err) {
                console.error('Questions query error:', err);
                return res.status(500).send('Error loading questions');
            }

            const logoPath = (rows.length > 0) ? rows[0].company_logos : '';

            // 1. GENERATE THE SAME GRID AS PREVIOUS PAGE
            // We use the specific company logo to populate the background grid
            const bgGridHtml = Array(40).fill(0).map(() =>
                `<img src="${logoPath}" class="bg-grid-item" onerror="this.style.opacity='0'">`
            ).join('');

            const questionItems = rows.map((row, index) => {
                const isLocked = !isPremium && index > 0; // First question (index 0) is always unlocked for non-premium users

                if (isLocked) {
                    return `
                        <div class="question-row locked-question" onclick="window.location.href='/premium'">
                            <div class="q-number locked-number">${index + 1}</div>
                            <div class="q-info">
                                <div class="q-title locked-title">${row.question_name || 'Untitled Question'}</div>
                                <div class="q-type locked-type">Interview Preparation</div>
                            </div>
                            <div class="q-status">
                                <span class="status-pill locked-pill">
                                    <i class="fa-solid fa-lock"></i> Premium Locked
                                </span>
                                <i class="fa-solid fa-lock lock-icon"></i>
                            </div>
                        </div>
                    `;
                } else {
                    return `
                        <a href="/problem/${row.id}" class="question-row">
                            <div class="q-number">${index + 1}</div>
                            <div class="q-info">
                                <div class="q-title">${row.question_name || 'Untitled Question'}</div>
                                <div class="q-type">Interview Preparation</div>
                            </div>
                            <div class="q-status">
                                <span class="status-pill">View Solution</span>
                                <i class="fa-solid fa-chevron-right"></i>
                            </div>
                        </a>
                    `;
                }
            }).join('');

            res.send(`
            <!DOCTYPE html>
            <html>
            <head>
                ${headLinks}
                <style>
                    :root {
                        --primary: #2563eb;
                        --text-main: #1e293b;
                        --text-muted: #64748b;
                        --bg-glass: rgba(255, 255, 255, 0.8);
                        --border: #e2e8f0;
                    }

                    body { 
                        margin: 0; 
                        background: #f1f5f9; 
                        font-family: 'Inter', sans-serif; 
                        overflow-x: hidden;
                    }

                    /* 2. THE SAME GRID BACKGROUND LOGIC */
                    .background-container {
                        position: fixed;
                        top: 0; left: 0; width: 100vw; height: 100vh;
                        display: grid;
                        grid-template-columns: repeat(8, 1fr);
                        gap: 20px;
                        padding: 20px;
                        z-index: -2;
                        opacity: 0.15; /* Subtler than the landing page to keep list readable */
                    }
                    .bg-grid-item {
                        width: 100%; aspect-ratio: 1; object-fit: contain;
                        filter: grayscale(100%);
                    }
                    .blur-overlay {
                        position: fixed;
                        top: 0; left: 0; width: 100vw; height: 100vh;
                        background: rgba(248, 250, 252, 0.7);
                        backdrop-filter: blur(12px); /* Matches the "next level" feel */
                        -webkit-backdrop-filter: blur(12px);
                        z-index: -1;
                    }

                    /* CONTENT LAYOUT */
                    .main-content { padding: 40px; max-width: 900px; margin: 0 auto; position: relative; z-index: 1; }

                    .breadcrumb { margin-bottom: 24px; font-size: 0.9rem; }
                    .breadcrumb a { color: var(--primary); text-decoration: none; font-weight: 600; }
                    .breadcrumb-separator { margin: 0 8px; color: var(--text-muted); }

                    /* HEADER CARD */
                    .company-header {
                        display: flex; align-items: center; gap: 20px;
                        background: var(--bg-glass);
                        padding: 25px; border-radius: 20px;
                        border: 1px solid white;
                        box-shadow: 0 10px 30px rgba(0,0,0,0.05);
                        margin-bottom: 35px;
                    }
                    .header-logo {
                        width: 60px; height: 60px; background: white;
                        border-radius: 12px; padding: 8px;
                        box-shadow: 0 4px 10px rgba(0,0,0,0.05);
                        object-fit: contain;
                    }
                    .header-info h1 { margin: 0; font-size: 1.6rem; color: var(--text-main); font-weight: 800; }

                    /* LIST DESIGN */
                    .question-list { display: flex; flex-direction: column; gap: 10px; }

                    .question-row {
                        background: white;
                        padding: 16px 20px;
                        border-radius: 16px;
                        display: flex;
                        align-items: center;
                        text-decoration: none;
                        border: 1px solid var(--border);
                        transition: all 0.2s ease;
                    }

                    .question-row:hover {
                        border-color: var(--primary);
                        transform: translateX(10px);
                        box-shadow: 0 4px 20px rgba(37, 99, 235, 0.1);
                    }

                    .q-number { font-weight: 800; color: #cbd5e1; width: 35px; }
                    .q-info { flex: 1; }
                    .q-title { font-weight: 700; color: var(--text-main); font-size: 1.05rem; }
                    .q-type { font-size: 0.75rem; color: var(--text-muted); text-transform: uppercase; margin-top: 2px; }

                    .status-pill {
                        background: #eff6ff; color: var(--primary);
                        padding: 6px 14px; border-radius: 20px;
                        font-size: 0.8rem; font-weight: 700;
                        transition: 0.2s;
                    }

                    .question-row:hover .status-pill { background: var(--primary); color: white; }

                    /* LOCKED QUESTION STYLES - PROFESSIONAL PREMIUM LOOK */
                    .question-row.locked-question {
                        cursor: pointer;
                        position: relative;
                        background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
                        border: 2px solid #e2e8f0;
                        filter: grayscale(0.3);
                        overflow: hidden;
                    }

                    .question-row.locked-question::before {
                        content: '';
                        position: absolute;
                        top: 0;
                        left: 0;
                        right: 0;
                        height: 4px;
                        background: linear-gradient(90deg, #f59e0b 0%, #d97706 50%, #f59e0b 100%);
                        animation: shimmer 2s infinite;
                    }

                    @keyframes shimmer {
                        0% { transform: translateX(-100%); }
                        100% { transform: translateX(100%); }
                    }

                    .question-row.locked-question:hover {
                        border-color: #f59e0b;
                        transform: translateX(5px);
                        box-shadow: 0 4px 20px rgba(245, 158, 11, 0.15);
                        filter: grayscale(0);
                    }

                    .question-row.locked-question .locked-number {
                        color: #cbd5e1 !important;
                        position: relative;
                    }

                    .question-row.locked-question .locked-title {
                        color: #64748b !important;
                        position: relative;
                    }

                    .question-row.locked-question .locked-type {
                        color: #94a3b8 !important;
                    }

                    .locked-pill {
                        background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%) !important;
                        color: white !important;
                        display: inline-flex;
                        align-items: center;
                        gap: 6px;
                        font-weight: 700;
                        box-shadow: 0 2px 8px rgba(245, 158, 11, 0.3);
                    }

                    .lock-icon {
                        color: #f59e0b;
                        font-size: 1.2rem;
                        animation: pulse 2s infinite;
                    }

                    @keyframes pulse {
                        0%, 100% { opacity: 1; transform: scale(1); }
                        50% { opacity: 0.7; transform: scale(1.1); }
                    }

                    /* UPGRADE MODAL */
                    .modal-overlay {
                        display: none;
                        position: fixed;
                        top: 0;
                        left: 0;
                        width: 100%;
                        height: 100%;
                        background: rgba(0, 0, 0, 0.6);
                        backdrop-filter: blur(8px);
                        z-index: 10000;
                        align-items: center;
                        justify-content: center;
                    }

                    .modal-overlay.active {
                        display: flex;
                    }

                    .upgrade-modal {
                        background: white;
                        border-radius: 24px;
                        padding: 40px;
                        max-width: 500px;
                        width: 90%;
                        box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
                        animation: modalSlideIn 0.3s ease-out;
                        position: relative;
                    }

                    @keyframes modalSlideIn {
                        from {
                            opacity: 0;
                            transform: translateY(-20px);
                        }
                        to {
                            opacity: 1;
                            transform: translateY(0);
                        }
                    }

                    .modal-close {
                        position: absolute;
                        top: 20px;
                        right: 20px;
                        background: #f1f5f9;
                        border: none;
                        width: 36px;
                        height: 36px;
                        border-radius: 50%;
                        cursor: pointer;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                        color: #64748b;
                        transition: 0.2s;
                    }

                    .modal-close:hover {
                        background: #e2e8f0;
                        color: #1e293b;
                    }

                    .modal-icon {
                        font-size: 3.5rem;
                        color: #f59e0b;
                        margin-bottom: 20px;
                        text-align: center;
                    }

                    .modal-title {
                        font-size: 1.8rem;
                        font-weight: 800;
                        color: var(--text-main);
                        margin-bottom: 12px;
                        text-align: center;
                    }

                    .modal-description {
                        color: var(--text-muted);
                        text-align: center;
                        margin-bottom: 30px;
                        line-height: 1.6;
                    }

                    .modal-features {
                        list-style: none;
                        padding: 0;
                        margin: 0 0 30px 0;
                    }

                    .modal-features li {
                        padding: 10px 0;
                        color: var(--text-main);
                        display: flex;
                        align-items: center;
                        gap: 12px;
                    }

                    .modal-features li i {
                        color: #10b981;
                        font-size: 1.1rem;
                    }

                    .modal-button {
                        width: 100%;
                        padding: 16px;
                        border-radius: 12px;
                        border: none;
                        font-weight: 700;
                        font-size: 1.1rem;
                        cursor: pointer;
                        transition: 0.2s;
                        background: linear-gradient(135deg, #2563eb 0%, #1e40af 100%);
                        color: white;
                        box-shadow: 0 4px 15px rgba(37, 99, 235, 0.3);
                    }

                    .modal-button:hover {
                        transform: translateY(-2px);
                        box-shadow: 0 6px 20px rgba(37, 99, 235, 0.4);
                    }
                </style>
            </head>
            <body>
                <div class="background-container">${bgGridHtml}</div>
                <div class="blur-overlay"></div>

                ${getSidebar('dashboard', email)}

                <div class="main-content">
                    <div class="breadcrumb">
                        <a href="/dashboard">Dashboard</a>
                        <span class="breadcrumb-separator">/</span>
                        <a href="/company/${encodeURIComponent(companyTag)}">${companyTag}</a>
                        <span class="breadcrumb-separator">/</span>
                        <span style="color: var(--text-main)">${companyName}</span>
                    </div>

                    <div class="company-header">
                        <img src="${logoPath}" class="header-logo" onerror="this.src='https://via.placeholder.com/60?text=${companyName[0]}'">
                        <div class="header-info">
                            <h1>${companyName}</h1>
                            <div style="color: var(--text-muted); font-size: 0.9rem;">${rows.length} Interview Questions</div>
                        </div>
                    </div>

                    <div class="question-list">
                        ${questionItems}
                    </div>
                </div>

                <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
                <script>
                    async function initiateRazorpayPayment() {
                        try {
                            // Show loading state
                            const lockedQuestions = document.querySelectorAll('.locked-question');
                            lockedQuestions.forEach(q => {
                                q.style.opacity = '0.6';
                                q.style.pointerEvents = 'none';
                            });

                            // 1. Create Razorpay Order
                            const orderResponse = await fetch('/create-order', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' }
                            });

                            const order = await orderResponse.json();

                            // Task 2: Redirect guest users to signup
                            if (!order.orderId && order.error && order.error.includes('Guest')) {
                                window.location.href = '/register-page';
                                return;
                            }

                            if (!order.orderId) {
                                throw new Error('Failed to create payment order');

                            }

                            // 2. Razorpay Options
                            const options = {
                                key: "${RAZORPAY_KEY_ID || 'rzp_live_S5hWNjR0jvY7Es'}",
                                amount: order.amount,
                                currency: order.currency,
                                order_id: order.orderId,
                                name: "OA Premium",
                                description: "Premium Access - Unlock All Questions",
                                prefill: {
                                    email: "${email}"
                                },
                                handler: async function (response) {
                                    // 3. Verify Payment on Server
                                    const verifyRes = await fetch('/verify-payment', {
                                        method: 'POST',
                                        headers: { 'Content-Type': 'application/json' },
                                        body: JSON.stringify({
                                            razorpay_order_id: response.razorpay_order_id,
                                            razorpay_payment_id: response.razorpay_payment_id,
                                            razorpay_signature: response.razorpay_signature
                                        })
                                    });

                                    const result = await verifyRes.json();
                                    if (result.success) {
                                        alert('✅ Payment successful! You are now a premium member. Page will reload...');
                                        // Reload page to show unlocked questions
                                        window.location.reload();
                                    } else {
                                        alert('❌ Payment verification failed: ' + (result.error || 'Unknown error'));
                                        lockedQuestions.forEach(q => {
                                            q.style.opacity = '1';
                                            q.style.pointerEvents = 'auto';
                                        });
                                    }
                                },
                                theme: {
                                    color: "#2563eb"
                                },
                                modal: {
                                    ondismiss: function() {
                                        lockedQuestions.forEach(q => {
                                            q.style.opacity = '1';
                                            q.style.pointerEvents = 'auto';
                                        });
                                    }
                                }
                            };

                            const rzp = new Razorpay(options);
                            rzp.open();

                        } catch (error) {
                            console.error('Payment Error:', error);
                            alert('❌ Error initiating payment: ' + error.message);
                            const lockedQuestions = document.querySelectorAll('.locked-question');
                            lockedQuestions.forEach(q => {
                                q.style.opacity = '1';
                                q.style.pointerEvents = 'auto';
                            });
                        }
                    }
                </script>
                ${footerTemplate}
            </body>
            </html>
        `);
        });
    });
});
// Old routes removed - using new 4-level structure

// ==================== LEVEL 3: PROBLEM VIEW ====================

app.get('/problem/:id', (req, res) => {
    const problemId = req.params.id;
    const email = req.session.userEmail;

    if (!email) return res.redirect('/');

    // Check user's premium status
    db.get("SELECT is_premium FROM users WHERE email = ?", [email], (err, user) => {
        if (err) {
            console.error('User query error:', err);
            return res.status(500).send('Error loading user data');
        }

        const isPremium = user?.is_premium === 1;

        db.get("SELECT * FROM pages WHERE id = ?", [problemId], (err, problem) => {
            if (err || !problem) return res.status(404).send("Problem not found");

            // Check if this question is locked for non-premium users
            if (!isPremium) {
                // Get all questions for this company_name to find the first one
                db.all(`SELECT id FROM pages WHERE company_tag = ? AND company_name = ? ORDER BY id ASC`, 
                    [problem.company_tag, problem.company_name], (err, allQuestions) => {
                        if (err) {
                            console.error('Questions query error:', err);
                            return res.status(500).send('Error checking question access');
                        }

                        // Check if this is NOT the first question (index 0)
                        const isFirstQuestion = allQuestions.length > 0 && allQuestions[0].id === parseInt(problemId);
                        
                        if (!isFirstQuestion) {
                            // Block access - show upgrade prompt
                            return res.send(`
                                <!DOCTYPE html>
                                <html>
                                <head>
                                    ${headLinks}
                                    <style>
                                        body { background: #f1f5f9; font-family: 'Inter', sans-serif; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
                                        .lock-container { background: white; padding: 60px 40px; border-radius: 24px; text-align: center; max-width: 500px; box-shadow: 0 20px 60px rgba(0,0,0,0.1); }
                                        .lock-icon { font-size: 4rem; color: #f59e0b; margin-bottom: 20px; animation: pulse 2s infinite; }
                                        @keyframes pulse {
                                            0%, 100% { transform: scale(1); }
                                            50% { transform: scale(1.1); }
                                        }
                                        h1 { font-size: 2rem; font-weight: 800; color: #1e293b; margin-bottom: 15px; }
                                        p { color: #64748b; font-size: 1.1rem; margin-bottom: 30px; line-height: 1.6; }
                                        .upgrade-btn { background: linear-gradient(135deg, #2563eb 0%, #1e40af 100%); color: white; padding: 16px 40px; border: none; border-radius: 12px; font-weight: 700; font-size: 1.1rem; cursor: pointer; box-shadow: 0 4px 20px rgba(37, 99, 235, 0.3); transition: 0.2s; text-decoration: none; display: inline-block; }
                                        .upgrade-btn:hover { transform: translateY(-2px); box-shadow: 0 6px 25px rgba(37, 99, 235, 0.4); }
                                        .back-link { display: inline-block; margin-top: 20px; color: #64748b; text-decoration: none; font-weight: 600; }
                                    </style>
                                </head>
                                <body>
                                    <div class="lock-container">
                                        <div class="lock-icon"><i class="fa-solid fa-lock"></i></div>
                                        <h1>Premium Content Locked</h1>
                                        <p>This question is available for Premium members only. Upgrade now to unlock all questions and exclusive features.</p>
                                        <a href="/premium" class="upgrade-btn">
                                            <i class="fa-solid fa-crown me-2"></i>Upgrade to Premium
                                        </a>
                                        <br>
                                        <a href="/company/${encodeURIComponent(problem.company_tag)}/${encodeURIComponent(problem.company_name)}" class="back-link">← Back to Questions</a>
                                    </div>
                                </body>
                                </html>
                            `);
                        } else {
                            // This IS the first question - allow access
                            continueWithProblemDisplay();
                        }
                    });
                } else {
                    // User is premium - allow access to all questions
                    continueWithProblemDisplay();
                }

                function continueWithProblemDisplay() {
                db.all("SELECT image_url FROM images WHERE page_id = ?", [problemId], (err, images) => {
            if (err) { console.error('Images query error:', err); images = []; }

            const filteredImages = (images || []).filter(img =>
                img.image_url && !img.image_url.includes('dicebear') && !img.image_url.includes('avatar')
            ).map(img => img.image_url);

            const problemText = formatProblemEditorial(problem.problem || '');
            const questionName = problem.question_name || 'Untitled Question';
            const companyTag = problem.company_tag || 'Unknown';
            const companyName = problem.company_name || 'Unknown';
            const logoPath = problem.company_logos || '';

            // Consistency: Generate background grid
            const bgGridHtml = Array(20).fill(0).map(() =>
                `<img src="${logoPath}" class="bg-grid-item" onerror="this.style.opacity='0'">`
            ).join('');

            res.send(`
                <!DOCTYPE html>
                <html lang="en">
                <head>
                    ${headLinks}
                    <style>
                        :root {
                            --primary: #2563eb;
                            --text-main: #1e293b;
                            --bg-glass: rgba(255, 255, 255, 0.9);
                            --border: #e2e8f0;
                        }

                        body { background: #f1f5f9; margin: 0; font-family: 'Inter', sans-serif; overflow-x: hidden; }

                        /* BACKGROUND GRID SYSTEM */
                        .background-container {
                            position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
                            display: grid; grid-template-columns: repeat(8, 1fr);
                            gap: 20px; padding: 20px; z-index: -2; opacity: 0.1;
                        }
                        .bg-grid-item { width: 100%; aspect-ratio: 1; object-fit: contain; filter: grayscale(1); }
                        .blur-overlay {
                            position: fixed; top: 0; left: 0; width: 100vw; height: 100vh;
                            background: rgba(248, 250, 252, 0.6); backdrop-filter: blur(15px); z-index: -1;
                        }

                        .main-content { padding: 40px; max-width: 1100px; margin: 0 auto; position: relative; z-index: 1; }

                        /* IMAGE VIEWER (NOT A SLIDER) */
                        .image-viewer-container {
                            position: relative;
                            background: white;
                            border-radius: 24px;
                            overflow: hidden;
                            box-shadow: 0 20px 40px rgba(0,0,0,0.1);
                            margin-bottom: 40px;
                            border: 1px solid var(--border);
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            min-height: 300px;
                            touch-action: pan-y pinch-zoom; /* Allow zoom but capture horizontal swipes */
                        }

                        .active-image {
                            max-width: 100%;
                            max-height: 500px;
                            object-fit: contain;
                            display: block;
                            transition: opacity 0.3s ease;
                        }

                        .nav-arrow {
                            position: absolute;
                            top: 50%;
                            transform: translateY(-50%);
                            background: rgba(255,255,255,0.9);
                            border: none;
                            width: 50px;
                            height: 50px;
                            border-radius: 50%;
                            cursor: pointer;
                            box-shadow: 0 4px 12px rgba(0,0,0,0.1);
                            z-index: 10;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            color: var(--primary);
                            font-size: 1.2rem;
                            transition: 0.2s;
                        }

                        .nav-arrow:hover { background: var(--primary); color: white; scale: 1.1; }
                        .nav-prev { left: 20px; }
                        .nav-next { right: 20px; }
                        
                        .image-counter {
                            position: absolute;
                            bottom: 20px;
                            background: rgba(0,0,0,0.6);
                            color: white;
                            padding: 5px 15px;
                            border-radius: 20px;
                            font-size: 0.8rem;
                            font-weight: 600;
                        }

                        /* PROBLEM TEXT CONTENT */
                        .problem-card {
                            background: var(--bg-glass);
                            padding: 40px;
                            border-radius: 24px;
                            border: 1px solid white;
                            box-shadow: 0 10px 30px rgba(0,0,0,0.05);
                        }

                        h1 { font-weight: 800; font-size: 2.2rem; color: var(--text-main); margin-top: 0; }
                        .problem-text { line-height: 1.8; color: #334155; font-size: 1.05rem; }

                        /* Code Formatting Styles from your original code */
                        .code-inline {
                            background: #0f172a;
                            border-radius: 12px;
                            padding: 20px;
                            margin: 24px 0;
                            font-family: 'JetBrains Mono', monospace;
                            color: #e2e8f0;
                            overflow-x: auto;
                            white-space: pre-wrap;
                        }
                    </style>
                </head>
                <body>
                    <div class="background-container">${bgGridHtml}</div>
                    <div class="blur-overlay"></div>

                    ${getSidebar('dashboard', email)}

                    <div class="main-content">
                        <div class="breadcrumb">
                            <a href="/dashboard">Dashboard</a> /
                            <a href="/company/${encodeURIComponent(companyTag)}">${companyTag}</a> /
                            <a href="/company/${encodeURIComponent(companyTag)}/${encodeURIComponent(companyName)}">${companyName}</a>
                        </div>

                        ${filteredImages.length > 0 ? `
                        <div class="image-viewer-container" id="viewer">
                            ${filteredImages.length > 1 ? `
                                <button class="nav-arrow nav-prev" onclick="changeImage(-1)"><i class="fa-solid fa-chevron-left"></i></button>
                                <button class="nav-arrow nav-next" onclick="changeImage(1)"><i class="fa-solid fa-chevron-right"></i></button>
                            ` : ''}
                            
                            <img id="mainImg" src="${filteredImages[0]}" class="active-image">
                            
                            <div class="image-counter">
                                <span id="currentIdx">1</span> / ${filteredImages.length}
                            </div>
                        </div>
                        ` : ''}

                        <div class="problem-card">
                            <h1>${questionName}</h1>
                            <div class="problem-text">
                                ${problemText}
                            </div>
                        </div>
                    </div>

                    <script>
                        const images = ${JSON.stringify(filteredImages)};
                        let currentIndex = 0;
                        const imgElement = document.getElementById('mainImg');
                        const counterElement = document.getElementById('currentIdx');
                        const viewer = document.getElementById('viewer');

                        function changeImage(dir) {
                            currentIndex = (currentIndex + dir + images.length) % images.length;
                            // Fade effect
                            imgElement.style.opacity = 0;
                            setTimeout(() => {
                                imgElement.src = images[currentIndex];
                                counterElement.innerText = currentIndex + 1;
                                imgElement.style.opacity = 1;
                            }, 200);
                        }

                        // TOUCH SWIPE LOGIC
                        let touchStartX = 0;
                        let touchEndX = 0;

                        viewer.addEventListener('touchstart', e => {
                            touchStartX = e.changedTouches[0].screenX;
                        }, false);

                        viewer.addEventListener('touchend', e => {
                            touchEndX = e.changedTouches[0].screenX;
                            handleSwipe();
                        }, false);

                        function handleSwipe() {
                            const threshold = 50; // pixels
                            if (touchEndX < touchStartX - threshold) changeImage(1); // Swipe Left
                            if (touchEndX > touchStartX + threshold) changeImage(-1); // Swipe Right
                        }

                        // KEYBOARD NAV
                        document.addEventListener('keydown', e => {
                            if (e.key === 'ArrowLeft') changeImage(-1);
                            if (e.key === 'ArrowRight') changeImage(1);
                        });
                    </script>
                    ${footerTemplate}
                </body>
                </html>
            `);
                    });
                }
        });
    });
});
// Keep /view-external/:id for backward compatibility
app.get('/view-external/:id', (req, res) => {
    res.redirect(`/problem/${req.params.id}`);
});

// ==================== PREMIUM SUBSCRIPTION ROUTE ====================
app.get('/premium', (req, res) => {
    const email = req.session.userEmail;

    if (!email) return res.redirect('/');

    db.get("SELECT is_premium FROM users WHERE email = ?", [email], (err, user) => {
        const isPremium = user?.is_premium === 1;

        if (isPremium) {
            return res.send(`
                <!DOCTYPE html>
                <html>
                    <head>${headLinks}</head>
                    <body>
                        ${getSidebar('dashboard')}
                        <div class="main-content" style="max-width: 600px; margin: 60px auto; text-align: center;">
                            <i class="fa-solid fa-crown" style="font-size: 4rem; color: #f59e0b; margin-bottom: 20px;"></i>
                            <h1 style="font-size: 2rem; font-weight: 800; margin-bottom: 15px;">You're Already Premium!</h1>
                            <p style="color: #64748b; font-size: 1.1rem; margin-bottom: 30px;">You have unlimited access to all questions</p>
                            <button class="btn btn-primary btn-lg" onclick="window.location.href='/dashboard'" style="padding: 12px 40px; font-weight: 700;">
                                ← Back to Dashboard
                            </button>
                        </div>
                    </body>
                </html>
                `);
        }

        // Serve the premium.html file for non-premium users
        res.sendFile(path.join(__dirname, 'public', 'premium.html'));
    });
});

// ==================== RAZORPAY PAYMENT ROUTES ====================

app.post('/create-order', (req, res) => {
    // Task 4: Block guest user from accessing Razorpay
    if (req.session?.userEmail === 'guest@acetest.com') {
        return res.status(403).json({ error: 'Guest users cannot purchase. Please sign up for a full account.' });
    }

    // This works for both registration and dashboard flows
    // For registration: called after user registers
    // For dashboard: user has session already

    const options = {
        amount: 10000, // Amount in paise (₹100)
        currency: 'INR',
        receipt: `receipt_${Date.now()}`,
        payment_capture: 1 // Auto-capture payment
    };

    razorpay.orders.create(options, (err, order) => {
        if (err) {
            console.error('Razorpay Order Error:', err);
            return res.status(500).json({ error: 'Failed to create order' });
        }

        // Store order details in a temporary session (if user has session)
        if (req.session && req.session.userEmail) {
            req.session.razorpayOrderId = order.id;
            req.session.razorpayAmount = order.amount;
        }

        res.json({
            orderId: order.id,
            keyId: RAZORPAY_KEY_ID,
            amount: order.amount,
            currency: order.currency
        });
    });
});

app.post('/verify-payment', (req, res) => {
    const email = req.session.userEmail;

    if (!email) {
        return res.status(401).json({ error: 'Unauthorized' });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    try {
        // Verify signature
        const hmac = crypto.createHmac('sha256', RAZORPAY_KEY_SECRET);
        hmac.update(razorpay_order_id + '|' + razorpay_payment_id);
        const generated_signature = hmac.digest('hex');

        if (generated_signature === razorpay_signature) {
            // Payment verified! Update user as premium
            const updateSql = "UPDATE users SET is_premium = 1 WHERE email = ?";
            db.run(updateSql, [email], (err) => {
                if (err) {
                    console.error('Database Error:', err);
                    return res.status(500).json({ error: 'Failed to update user' });
                }

                res.json({
                    success: true,
                    message: 'Payment successful! You are now a premium member.'
                });
            });
        } else {
            res.status(400).json({
                success: false,
                error: 'Payment verification failed. Invalid signature.'
            });
        }
    } catch (error) {
        console.error('Verification Error:', error);
        res.status(500).json({ error: 'Payment verification error' });
    }
});

// ==================== USER ROUTES ====================

app.get('/daily-challenge', async (req, res) => {
    if (!req.session.userEmail) return res.redirect('/');
    const dailyQuestion = await getDailyChallenge();
    if (dailyQuestion) {
        res.redirect(`/problem/${dailyQuestion._id}`);
    } else {
        res.send("No questions available for today.");
    }
});
// Add this new route
app.get('/my-profile', (req, res) => {
    if (!req.session.userEmail) return res.redirect('/');

    db.get("SELECT * FROM users WHERE email = ?", [req.session.userEmail], (err, user) => {
        if (err || !user) return res.redirect('/');

        const solvedArray = JSON.parse(user.solved_questions || "[]");
        const bookmarkedArray = JSON.parse(user.bookmarkedQuestions || "[]");
        const isPremium = user.is_premium === 1;

        res.send(`
            <!DOCTYPE html>
            <html lang="en">
                <head>
                    ${headLinks}
                    <style>
                        .profile-header {
                            background: linear-gradient(135deg, #2563eb 0%, #1e40af 100%);
                            color: white;
                            padding: 50px 40px;
                            border-radius: 16px;
                            margin-bottom: 30px;
                            position: relative;
                            overflow: hidden;
                        }
                        
                        body.dark-mode .profile-header {
                            background: linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%);
                        }
                        
                        .profile-header::before {
                            content: '';
                            position: absolute;
                            top: -50%;
                            right: -10%;
                            width: 300px;
                            height: 300px;
                            background: rgba(255,255,255,0.1);
                            border-radius: 50%;
                        }
                        
                        .profile-header-content {
                            display: flex;
                            align-items: flex-start;
                            justify-content: space-between;
                            position: relative;
                            z-index: 1;
                        }
                        
                        .avatar-large {
                            width: 120px;
                            height: 120px;
                            background: rgba(255,255,255,0.2);
                            border-radius: 50%;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            font-size: 3rem;
                            font-weight: bold;
                            margin-bottom: 20px;
                            border: 3px solid rgba(255,255,255,0.3);
                        }
                        
                        .profile-info h1 {
                            font-size: 2rem;
                            font-weight: 800;
                            margin-bottom: 8px;
                        }
                        
                        .profile-info p {
                            font-size: 1.1rem;
                            opacity: 0.9;
                            margin-bottom: 15px;
                        }
                        
                        .profile-badge {
                            display: inline-block;
                            background: rgba(255,255,255,0.2);
                            padding: 6px 14px;
                            border-radius: 20px;
                            font-size: 0.9rem;
                            font-weight: 600;
                            border: 1px solid rgba(255,255,255,0.3);
                        }
                        
                        .edit-btn {
                            background: rgba(255,255,255,0.95);
                            color: #2563eb;
                            border: none;
                            border-radius: 8px;
                            padding: 12px 28px;
                            cursor: pointer;
                            font-weight: 700;
                            font-size: 0.95rem;
                            transition: all 0.3s ease;
                            box-shadow: 0 4px 15px rgba(0,0,0,0.2);
                        }
                        
                        .edit-btn:hover {
                            transform: translateY(-2px);
                            box-shadow: 0 6px 20px rgba(0,0,0,0.25);
                        }
                        
                        .stats-grid {
                            display: grid;
                            grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
                            gap: 20px;
                            margin-bottom: 40px;
                        }
                        
                        .stat-box {
                            background: var(--bg-secondary);
                            border: 1px solid var(--border-color);
                            padding: 25px;
                            border-radius: 12px;
                            text-align: center;
                            transition: all 0.3s ease;
                        }
                        
                        .stat-box:hover {
                            transform: translateY(-4px);
                            box-shadow: var(--shadow-lg);
                            border-color: #2563eb;
                        }
                        
                        body.dark-mode .stat-box:hover {
                            border-color: #7c3aed;
                        }
                        
                        .stat-number {
                            font-size: 2.2rem;
                            font-weight: 800;
                            color: #2563eb;
                            margin-bottom: 8px;
                        }
                        
                        body.dark-mode .stat-number {
                            color: #a78bfa;
                        }
                        
                        .stat-label {
                            font-size: 0.9rem;
                            color: var(--text-secondary);
                            font-weight: 600;
                            text-transform: uppercase;
                            letter-spacing: 0.5px;
                        }
                        
                        .profile-card {
                            background: var(--bg-secondary);
                            border-radius: 12px;
                            padding: 30px;
                            border: 1px solid var(--border-color);
                            margin-bottom: 24px;
                            transition: all 0.3s ease;
                        }
                        
                        .profile-card:hover {
                            box-shadow: var(--shadow-md);
                        }
                        
                        .profile-card h5 {
                            font-weight: 700;
                            margin-bottom: 24px;
                            color: var(--text-primary);
                            display: flex;
                            align-items: center;
                            gap: 10px;
                        }
                        
                        .section-icon {
                            width: 32px;
                            height: 32px;
                            background: linear-gradient(135deg, #2563eb 0%, #1e40af 100%);
                            border-radius: 8px;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            color: white;
                        }
                        
                        body.dark-mode .section-icon {
                            background: linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%);
                        }
                        
                        .info-row {
                            display: flex;
                            justify-content: space-between;
                            align-items: center;
                            padding: 16px 0;
                            border-bottom: 1px solid var(--border-color);
                        }
                        
                        .info-row:last-child {
                            border-bottom: none;
                        }
                        
                        .info-label {
                            color: var(--text-secondary);
                            font-weight: 600;
                            font-size: 0.95rem;
                        }
                        
                        .info-value {
                            font-weight: 600;
                            color: var(--text-primary);
                            font-size: 0.95rem;
                        }
                        
                        .info-empty {
                            color: #94a3b8;
                            font-style: italic;
                        }
                        
                        .social-links {
                            display: flex;
                            gap: 12px;
                            margin-top: 0;
                            flex-wrap: wrap;
                        }
                        
                        .social-btn {
                            padding: 10px 18px;
                            border-radius: 8px;
                            text-decoration: none;
                            font-weight: 600;
                            display: inline-flex;
                            align-items: center;
                            gap: 8px;
                            font-size: 0.9rem;
                            transition: all 0.3s ease;
                            border: 2px solid transparent;
                        }
                        
                        .github-btn {
                            background: #1e293b;
                            color: white;
                            border-color: #1e293b;
                        }
                        
                        body.dark-mode .github-btn {
                            background: #334155;
                            border-color: #475569;
                        }
                        
                        .github-btn:hover {
                            transform: translateY(-2px);
                            box-shadow: 0 4px 12px rgba(30,41,59,0.3);
                        }
                        
                        .linkedin-btn {
                            background: #0077b5;
                            color: white;
                            border-color: #0077b5;
                        }
                        
                        .linkedin-btn:hover {
                            transform: translateY(-2px);
                            box-shadow: 0 4px 12px rgba(0,119,181,0.3);
                        }
                        
                        .instagram-btn {
                            background: linear-gradient(135deg, #e1306c 0%, #fd1d1d 100%);
                            color: white;
                            border-color: #e1306c;
                        }
                        
                        .instagram-btn:hover {
                            transform: translateY(-2px);
                            box-shadow: 0 4px 12px rgba(225,48,108,0.3);
                        }
                    </style>
                </head>
                <body>
                    ${getSidebar('profile', req.session.userEmail)}
                    <div class="main-content">
                        <div style="max-width: 1000px;">
                            <!-- Header with Avatar and Edit Button -->
                            <div class="profile-header">
                                <div class="profile-header-content">
                                    <div>
                                        <div class="avatar-large">${user.fullName ? user.fullName.charAt(0).toUpperCase() : user.email.charAt(0).toUpperCase()}</div>
                                        <div class="profile-info">
                                            <h1>${user.fullName || 'User Profile'}</h1>
                                            <p>${user.email}</p>
                                            <div>
                                                ${isPremium ? '<span class="profile-badge">✨ Premium Member</span>' : '<span class="profile-badge">📚 Free Member</span>'}
                                            </div>
                                        </div>
                                    </div>
                                    <a href="/edit-profile" class="edit-btn">
                                        <i class="fa-solid fa-pen-to-square me-2"></i>Edit Profile
                                    </a>
                                </div>
                            </div>

                            <!-- Statistics -->
                            <div class="stats-grid">
                                <div class="stat-box">
                                    <div class="stat-number">${solvedArray.length}</div>
                                    <div class="stat-label">Problems Solved</div>
                                </div>
                                <div class="stat-box">
                                    <div class="stat-number">${bookmarkedArray.length}</div>
                                    <div class="stat-label">Bookmarked</div>
                                </div>
                                <div class="stat-box">
                                    <div class="stat-number">${isPremium ? '✅' : '❌'}</div>
                                    <div class="stat-label">${isPremium ? 'Premium Active' : 'Free Plan'}</div>
                                </div>
                            </div>

                            <!-- Basic Information -->
                            <div class="profile-card">
                                <h5>
                                    <div class="section-icon">
                                        <i class="fa-solid fa-circle-info"></i>
                                    </div>
                                    Basic Information
                                </h5>
                                <div class="info-row">
                                    <span class="info-label">Full Name</span>
                                    <span class="info-value">${user.fullName || '<span class="info-empty">Not Added</span>'}</span>
                                </div>
                                <div class="info-row">
                                    <span class="info-label">Email</span>
                                    <span class="info-value">${user.email}</span>
                                </div>
                                <div class="info-row">
                                    <span class="info-label">Mobile Number</span>
                                    <span class="info-value">${user.mobile || '<span class="info-empty">Not Added</span>'}</span>
                                </div>
                                <div class="info-row">
                                    <span class="info-label">College / University</span>
                                    <span class="info-value">${user.college || '<span class="info-empty">Not Added</span>'}</span>
                                </div>
                                <div class="info-row">
                                    <span class="info-label">Year of Study</span>
                                    <span class="info-value">${user.yearOfStudy || '<span class="info-empty">Not Added</span>'}</span>
                                </div>
                            </div>

                            <!-- Social Links -->
                            <div class="profile-card">
                                <h5>
                                    <div class="section-icon">
                                        <i class="fa-solid fa-share-nodes"></i>
                                    </div>
                                    Social Links
                                </h5>
                                <div class="social-links">
                                    ${user.github ? `<a href="${user.github}" target="_blank" rel="noopener noreferrer" class="social-btn github-btn"><i class="fa-brands fa-github"></i> GitHub</a>` : ''}
                                    ${user.linkedin ? `<a href="${user.linkedin}" target="_blank" rel="noopener noreferrer" class="social-btn linkedin-btn"><i class="fa-brands fa-linkedin"></i> LinkedIn</a>` : ''}
                                    ${user.instagram ? `<a href="${user.instagram}" target="_blank" rel="noopener noreferrer" class="social-btn instagram-btn"><i class="fa-brands fa-instagram"></i> Instagram</a>` : ''}
                                    ${!user.github && !user.linkedin && !user.instagram ? '<p class="text-muted">No social links added. <a href="/edit-profile" style="color: #2563eb; font-weight: 600;">Add them</a></p>' : ''}
                                </div>
                            </div>
                        </div>
                    </div>
                </body>
            </html>`);
    });
});
app.get('/edit-profile', (req, res) => {
    if (!req.session.userEmail) return res.redirect('/');
    
    // Prevent guest users from editing profile
    if (req.session.userEmail === 'guest@acetest.com') {
        return res.redirect('/my-profile');
    }

    db.get("SELECT * FROM users WHERE email = ?", [req.session.userEmail], (err, user) => {
        if (err || !user) return res.redirect('/');

        res.send(`
            <!DOCTYPE html>
            <html lang="en">
                <head>
                    ${headLinks}
                    <style>
                        .edit-container {
                            max-width: 700px;
                            margin: 0 auto;
                        }
                        
                        .edit-header {
                            margin-bottom: 40px;
                        }
                        
                        .edit-header h2 {
                            font-size: 2rem;
                            font-weight: 800;
                            margin-bottom: 8px;
                        }
                        
                        .edit-header p {
                            color: var(--text-secondary);
                            font-size: 1.05rem;
                        }
                        
                        .edit-form {
                            background: var(--bg-secondary);
                            border-radius: 16px;
                            padding: 40px;
                            border: 1px solid var(--border-color);
                        }
                        
                        .form-section {
                            margin-bottom: 32px;
                        }
                        
                        .form-section-title {
                            font-size: 0.85rem;
                            font-weight: 700;
                            text-transform: uppercase;
                            letter-spacing: 0.5px;
                            color: var(--text-secondary);
                            margin-bottom: 16px;
                            display: flex;
                            align-items: center;
                            gap: 10px;
                        }
                        
                        .form-section-icon {
                            width: 24px;
                            height: 24px;
                            background: linear-gradient(135deg, #2563eb 0%, #1e40af 100%);
                            border-radius: 6px;
                            display: flex;
                            align-items: center;
                            justify-content: center;
                            color: white;
                            font-size: 0.75rem;
                        }
                        
                        body.dark-mode .form-section-icon {
                            background: linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%);
                        }
                        
                        .form-group {
                            margin-bottom: 20px;
                        }
                        
                        .form-group label {
                            font-weight: 600;
                            margin-bottom: 8px;
                            display: block;
                            color: var(--text-primary);
                            font-size: 0.95rem;
                        }
                        
                        .form-control {
                            width: 100%;
                            border: 2px solid var(--border-color);
                            border-radius: 8px;
                            padding: 12px 15px;
                            font-family: 'Inter', sans-serif;
                            font-size: 0.95rem;
                            background: var(--bg-primary);
                            color: var(--text-primary);
                            transition: all 0.3s ease;
                        }
                        
                        .form-control:focus {
                            outline: none;
                            border-color: #2563eb;
                            box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.1);
                        }
                        
                        body.dark-mode .form-control:focus {
                            border-color: #7c3aed;
                            box-shadow: 0 0 0 3px rgba(124, 58, 237, 0.1);
                        }
                        
                        .form-row {
                            display: grid;
                            grid-template-columns: 1fr 1fr;
                            gap: 20px;
                        }
                        
                        .button-group {
                            display: flex;
                            gap: 12px;
                            margin-top: 32px;
                        }
                        
                        .btn-save {
                            flex: 1;
                            background: linear-gradient(135deg, #2563eb 0%, #1e40af 100%);
                            color: white;
                            border: none;
                            border-radius: 8px;
                            padding: 14px 28px;
                            font-weight: 700;
                            cursor: pointer;
                            font-size: 0.95rem;
                            transition: all 0.3s ease;
                            box-shadow: 0 4px 15px rgba(37, 99, 235, 0.3);
                        }
                        
                        body.dark-mode .btn-save {
                            background: linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%);
                            box-shadow: 0 4px 15px rgba(124, 58, 237, 0.3);
                        }
                        
                        .btn-save:hover {
                            transform: translateY(-2px);
                            box-shadow: 0 6px 20px rgba(37, 99, 235, 0.4);
                        }
                        
                        .btn-cancel {
                            flex: 1;
                            background: var(--bg-tertiary);
                            color: var(--text-primary);
                            border: 2px solid var(--border-color);
                            border-radius: 8px;
                            padding: 14px 28px;
                            font-weight: 700;
                            cursor: pointer;
                            font-size: 0.95rem;
                            transition: all 0.3s ease;
                        }
                        
                        .btn-cancel:hover {
                            background: var(--border-color);
                        }
                        
                        @media (max-width: 768px) {
                            .form-row {
                                grid-template-columns: 1fr;
                            }
                        }
                    </style>
                </head>
                <body>
                    ${getSidebar('profile', req.session.userEmail)}
                    <div class="main-content">
                        <div class="edit-container">
                            <div class="edit-header">
                                <h2>Edit Profile</h2>
                                <p>Update your personal information and social links</p>
                            </div>

                            <form method="POST" action="/update-profile" class="edit-form">
                                <!-- Basic Information Section -->
                                <div class="form-section">
                                    <div class="form-section-title">
                                        <div class="form-section-icon">
                                            <i class="fa-solid fa-user"></i>
                                        </div>
                                        Personal Information
                                    </div>
                                    
                                    <div class="form-group">
                                        <label for="fullName">Full Name</label>
                                        <input type="text" id="fullName" name="fullName" class="form-control" value="${user.fullName || ''}" placeholder="Enter your full name" required>
                                    </div>

                                    <div class="form-group">
                                        <label for="email">Email Address</label>
                                        <input type="email" id="email" class="form-control" value="${user.email}" disabled style="background: var(--bg-tertiary); cursor: not-allowed;">
                                    </div>

                                    <div class="form-group">
                                        <label for="mobile">Mobile Number</label>
                                        <input type="tel" id="mobile" name="mobile" class="form-control" value="${user.mobile || ''}" placeholder="Enter your phone number" required>
                                    </div>
                                </div>

                                <!-- Education Section -->
                                <div class="form-section">
                                    <div class="form-section-title">
                                        <div class="form-section-icon">
                                            <i class="fa-solid fa-graduation-cap"></i>
                                        </div>
                                        Education
                                    </div>
                                    
                                    <div class="form-group">
                                        <label for="college">College / University</label>
                                        <input type="text" id="college" name="college" class="form-control" value="${user.college || ''}" placeholder="Enter your college name">
                                    </div>

                                    <div class="form-group">
                                        <label for="yearOfStudy">Year of Study</label>
                                        <select id="yearOfStudy" name="yearOfStudy" class="form-control">
                                            <option value="">Select Year</option>
                                            <option value="1st Year" ${user.yearOfStudy === '1st Year' ? 'selected' : ''}>1st Year</option>
                                            <option value="2nd Year" ${user.yearOfStudy === '2nd Year' ? 'selected' : ''}>2nd Year</option>
                                            <option value="3rd Year" ${user.yearOfStudy === '3rd Year' ? 'selected' : ''}>3rd Year</option>
                                            <option value="4th Year" ${user.yearOfStudy === '4th Year' ? 'selected' : ''}>4th Year</option>
                                            <option value="Graduate" ${user.yearOfStudy === 'Graduate' ? 'selected' : ''}>Graduate</option>
                                        </select>
                                    </div>
                                </div>

                                <!-- Social Links Section -->
                                <div class="form-section">
                                    <div class="form-section-title">
                                        <div class="form-section-icon">
                                            <i class="fa-solid fa-share-nodes"></i>
                                        </div>
                                        Social Profiles
                                    </div>
                                    
                                    <div class="form-group">
                                        <label for="github">GitHub Profile</label>
                                        <input type="url" id="github" name="github" class="form-control" value="${user.github || ''}" placeholder="https://github.com/username">
                                    </div>

                                    <div class="form-group">
                                        <label for="linkedin">LinkedIn Profile</label>
                                        <input type="url" id="linkedin" name="linkedin" class="form-control" value="${user.linkedin || ''}" placeholder="https://linkedin.com/in/username">
                                    </div>

                                    <div class="form-group">
                                        <label for="instagram">Instagram</label>
                                        <input type="url" id="instagram" name="instagram" class="form-control" value="${user.instagram || ''}" placeholder="https://instagram.com/username">
                                    </div>
                                </div>

                                <!-- Action Buttons -->
                                <div class="button-group">
                                    <button type="submit" class="btn-save">
                                        <i class="fa-solid fa-check me-2"></i>Save Changes
                                    </button>
                                    <a href="/my-profile" class="btn-cancel" style="display: flex; align-items: center; justify-content: center; text-decoration: none;">
                                        <i class="fa-solid fa-times me-2"></i>Cancel
                                    </a>
                                </div>
                            </form>
                        </div>
                    </div>
                </body>
            </html>`);
    });
});

app.post('/update-profile', (req, res) => {
    if (!req.session.userEmail) return res.redirect('/');
    
    // Prevent guest users from updating profile
    if (req.session.userEmail === 'guest@acetest.com') {
        return res.status(403).json({ error: 'Guest users cannot edit their profile' });
    }

    const { fullName, mobile, college, yearOfStudy, github, linkedin, instagram } = req.body;

    const updateSql = `
        UPDATE users 
        SET fullName = ?, mobile = ?, college = ?, yearOfStudy = ?, github = ?, linkedin = ?, instagram = ?
        WHERE email = ?
    `;

    db.run(updateSql, [fullName, mobile, college, yearOfStudy, github, linkedin, instagram, req.session.userEmail], (err) => {
        if (err) {
            console.error(err);
            return res.status(500).send("Error updating profile");
        }

        res.redirect('/my-profile');
    });
});

// ==================== PEOPLE / USERS LIST ====================


app.get('/people', (req, res) => {
    if (!req.session.userEmail) return res.redirect('/');

    db.all("SELECT email, fullName, college, yearOfStudy, solved_questions FROM users ORDER BY fullName ASC", [], (err, users) => {
        if (err || !users) return res.status(500).send("Error loading users");

        const userCards = users.map(user => {
            const solvedArray = JSON.parse(user.solved_questions || "[]");
            const solveCount = solvedArray.length;
            // Calculate a simple progress percentage (e.g., based on a target of 50 problems)
            const progress = Math.min((solveCount / 50) * 100, 100);
            const initial = user.fullName ? user.fullName.charAt(0).toUpperCase() : user.email.charAt(0).toUpperCase();

            return `
                <div class="user-card-wrapper" data-name="${(user.fullName || '').toLowerCase()}" data-college="${(user.college || '').toLowerCase()}">
                    <a href="/user/${encodeURIComponent(user.email)}" class="user-card">
                        <div class="user-card-body">
                            <div class="avatar-box">
                                ${initial}
                                <div class="status-indicator"></div>
                            </div>
                            <div class="user-meta-content">
                                <h6 class="name-text">${user.fullName || 'Anonymous User'}</h6>
                                <p class="college-text"><i class="fa-solid fa-building-columns me-1"></i> ${user.college || 'Independent Learner'}</p>
                            </div>
                        </div>
                        <div class="user-card-stats">
                            <div class="stat-header">
                                <span class="stat-label">Problems Solved</span>
                                <span class="stat-value">${solveCount}</span>
                            </div>
                            <div class="progress-container">
                                <div class="progress-fill" style="width: ${progress}%"></div>
                            </div>
                        </div>
                    </a>
                </div>
            `;
        }).join('');

        res.send(`
            <!DOCTYPE html>
            <html lang="en">
                <head>
                    ${headLinks}
                    <style>
                        :root {
                            --card-bg: #ffffff;
                            --accent: #2563eb;
                            --text-muted: #64748b;
                        }

                        body { background-color: #f8fafc; }

                        .people-container { max-width: 1100px; margin: 0 auto; padding: 20px; }

                        /* HEADER & SEARCH */
                        .page-header {
                            display: flex; justify-content: space-between; align-items: flex-end;
                            margin-bottom: 40px; gap: 20px; flex-wrap: wrap;
                        }
                        .header-title h2 { font-weight: 800; font-size: 2.2rem; margin: 0; color: #1e293b; }
                        .header-title p { color: var(--text-muted); margin: 5px 0 0; font-size: 1.1rem; }

                        .search-box {
                            position: relative; width: 300px;
                        }
                        .search-box i {
                            position: absolute; left: 15px; top: 50%; transform: translateY(-50%);
                            color: var(--text-muted);
                        }
                        .search-input {
                            width: 100%; padding: 12px 15px 12px 45px; border-radius: 12px;
                            border: 1px solid #e2e8f0; background: white; outline: none;
                            transition: 0.3s; font-weight: 500;
                        }
                        .search-input:focus { border-color: var(--accent); box-shadow: 0 0 0 4px rgba(37, 99, 235, 0.1); }

                        /* GRID SYSTEM */
                        .users-grid {
                            display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
                            gap: 20px;
                        }

                        /* USER CARD */
                        .user-card {
                            background: white; border-radius: 20px; padding: 20px;
                            text-decoration: none; color: inherit; display: block;
                            border: 1px solid #e2e8f0; transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
                        }
                        .user-card:hover {
                            transform: translateY(-5px); border-color: var(--accent);
                            box-shadow: 0 15px 30px rgba(0,0,0,0.05);
                        }

                        .user-card-body { display: flex; align-items: center; gap: 15px; margin-bottom: 20px; }

                        .avatar-box {
                            width: 56px; height: 56px; background: linear-gradient(135deg, #2563eb, #1e40af);
                            border-radius: 16px; display: flex; align-items: center; justify-content: center;
                            color: white; font-size: 1.5rem; font-weight: 800; position: relative;
                        }
                        .status-indicator {
                            position: absolute; bottom: -2px; right: -2px; width: 14px; height: 14px;
                            background: #22c55e; border: 3px solid white; border-radius: 50%;
                        }

                        .name-text { font-weight: 700; font-size: 1.1rem; margin: 0; color: #1e293b; }
                        .college-text { font-size: 0.85rem; color: var(--text-muted); margin: 3px 0 0; }

                        /* PROGRESS SECTION */
                        .user-card-stats { background: #f8fafc; padding: 15px; border-radius: 14px; }
                        .stat-header { display: flex; justify-content: space-between; margin-bottom: 8px; }
                        .stat-label { font-size: 0.75rem; font-weight: 700; color: var(--text-muted); text-transform: uppercase; }
                        .stat-value { font-size: 0.85rem; font-weight: 800; color: var(--accent); }

                        .progress-container { height: 6px; background: #e2e8f0; border-radius: 10px; overflow: hidden; }
                        .progress-fill { height: 100%; background: var(--accent); border-radius: 10px; }

                        body.dark-mode .user-card { background: #1e293b; border-color: #334155; }
                        body.dark-mode .name-text { color: white; }
                        body.dark-mode .user-card-stats { background: #0f172a; }
                    </style>
                </head>
                <body>
                    ${getSidebar('people', req.session.userEmail)}
                    <div class="main-content">
                        <div class="people-container">
                            <div class="page-header">
                                <div class="header-title">
                                    <h2>Community</h2>
                                    <p>Join ${users.length} peers on the road to success</p>
                                </div>
                                <div class="search-box">
                                    <i class="fa-solid fa-magnifying-glass"></i>
                                    <input type="text" id="userSearch" class="search-input" placeholder="Search by name or college...">
                                </div>
                            </div>

                            <div class="users-grid" id="usersGrid">
                                ${userCards}
                            </div>
                        </div>
                    </div>

                    <script>
                        document.getElementById('userSearch').addEventListener('input', function(e) {
                            const term = e.target.value.toLowerCase();
                            const cards = document.querySelectorAll('.user-card-wrapper');
                            
                            cards.forEach(card => {
                                const name = card.getAttribute('data-name');
                                const college = card.getAttribute('data-college');
                                if(name.includes(term) || college.includes(term)) {
                                    card.style.display = 'block';
                                } else {
                                    card.style.display = 'none';
                                }
                            });
                        });
                    </script>
                </body>
            </html>`);
    });
});
// ==================== VIEW OTHER USER'S PROFILE ====================


app.get('/user/:email', (req, res) => {
    if (!req.session.userEmail) return res.redirect('/');

    const viewingUserEmail = decodeURIComponent(req.params.email);

    db.get("SELECT * FROM users WHERE email = ?", [viewingUserEmail], (err, user) => {
        if (err || !user) return res.status(404).send("User not found");

        const solvedArray = JSON.parse(user.solved_questions || "[]");
        const bookmarkedArray = JSON.parse(user.bookmarkedQuestions || "[]");
        const isPremium = user.is_premium === 1;
        const isOwnProfile = user.email === req.session.userEmail;

        // Initial for Avatar
        const initial = user.fullName ? user.fullName.charAt(0).toUpperCase() : user.email.charAt(0).toUpperCase();

        res.send(`
            <!DOCTYPE html>
            <html lang="en">
                <head>
                    ${headLinks}
                    <style>
                        :root {
                            --primary: ${isPremium ? '#7c3aed' : '#2563eb'};
                            --primary-soft: ${isPremium ? '#f5f3ff' : '#eff6ff'};
                            --text-main: #1e293b;
                            --bg-glass: rgba(255, 255, 255, 0.8);
                        }

                        body { 
                            background: #f8fafc; 
                            margin: 0; 
                            font-family: 'Inter', sans-serif; 
                        }

                        /* CONSISTENT BACKGROUND PATTERN */
                        .bg-pattern {
                            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
                            z-index: -2; opacity: 0.03;
                            background-image: url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%239C92AC' fill-opacity='0.4'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2v-4h4v-2h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2v-4h4v-2H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E");
                        }
                        .blur-layer {
                            position: fixed; top: 0; left: 0; width: 100%; height: 100%;
                            backdrop-filter: blur(10px); z-index: -1;
                        }

                        .main-content { padding: 40px; max-width: 1100px; margin: 0 auto; position: relative; z-index: 1; }

                        /* PREMIUM PROFILE HEADER */
                        .profile-header {
                            background: ${isPremium ? 'linear-gradient(135deg, #7c3aed 0%, #4c1d95 100%)' : 'linear-gradient(135deg, #2563eb 0%, #1e40af 100%)'};
                            padding: 60px 40px;
                            border-radius: 32px;
                            color: white;
                            display: flex;
                            align-items: center;
                            justify-content: space-between;
                            margin-bottom: 40px;
                            box-shadow: 0 20px 40px rgba(0,0,0,0.1);
                            position: relative;
                            overflow: hidden;
                        }

                        .profile-header::after {
                            content: ''; position: absolute; top: -20%; right: -10%;
                            width: 300px; height: 300px; background: rgba(255,255,255,0.1);
                            border-radius: 50%;
                        }

                        .user-meta { display: flex; align-items: center; gap: 30px; }
                        
                        .avatar-circle {
                            width: 120px; height: 120px;
                            background: rgba(255,255,255,0.2);
                            border: 4px solid rgba(255,255,255,0.3);
                            border-radius: 50%;
                            display: flex; align-items: center; justify-content: center;
                            font-size: 3.5rem; font-weight: 800;
                            box-shadow: 0 10px 20px rgba(0,0,0,0.1);
                        }

                        .user-details h1 { margin: 0; font-size: 2.4rem; font-weight: 800; }
                        .user-details p { margin: 5px 0 15px; opacity: 0.8; font-size: 1.1rem; }
                        
                        .badge-premium {
                            background: rgba(255,255,255,0.2);
                            padding: 6px 16px; border-radius: 30px;
                            font-size: 0.85rem; font-weight: 700;
                            border: 1px solid rgba(255,255,255,0.4);
                            text-transform: uppercase; letter-spacing: 1px;
                        }

                        /* STATS GRID */
                        .stats-row { 
                            display: grid; grid-template-columns: repeat(3, 1fr); 
                            gap: 20px; margin-bottom: 30px; 
                        }
                        .stat-card {
                            background: white; padding: 25px; border-radius: 24px;
                            border: 1px solid #e2e8f0; text-align: center;
                            transition: transform 0.3s ease;
                        }
                        .stat-card:hover { transform: translateY(-5px); border-color: var(--primary); }
                        .stat-val { font-size: 2rem; font-weight: 800; color: var(--primary); }
                        .stat-lab { color: #64748b; font-size: 0.85rem; font-weight: 600; text-transform: uppercase; }

                        /* INFO CARDS */
                        .info-grid { display: grid; grid-template-columns: 2fr 1fr; gap: 30px; }
                        .card-panel {
                            background: var(--bg-glass);
                            padding: 30px; border-radius: 24px;
                            border: 1px solid white;
                            box-shadow: 0 10px 30px rgba(0,0,0,0.03);
                        }
                        .card-title {
                            display: flex; align-items: center; gap: 12px;
                            font-weight: 800; font-size: 1.2rem; margin-bottom: 25px;
                            color: var(--text-main);
                        }
                        .card-title i { color: var(--primary); }

                        .data-row {
                            display: flex; justify-content: space-between;
                            padding: 15px 0; border-bottom: 1px solid #f1f5f9;
                        }
                        .data-label { color: #64748b; font-weight: 600; }
                        .data-value { color: var(--text-main); font-weight: 700; }

                        /* SOCIAL BUTTONS */
                        .social-stack { display: flex; flex-direction: column; gap: 10px; }
                        .social-link-btn {
                            display: flex; align-items: center; gap: 12px;
                            padding: 12px 20px; border-radius: 12px;
                            text-decoration: none; font-weight: 700; color: white;
                            transition: 0.2s;
                        }
                        .social-link-btn:hover { filter: brightness(1.1); transform: scale(1.02); }
                        .github { background: #1e293b; }
                        .linkedin { background: #0077b5; }
                        .instagram { background: #e1306c; }

                        .edit-profile-btn {
                            background: white; color: var(--primary);
                            padding: 12px 24px; border-radius: 12px;
                            text-decoration: none; font-weight: 800;
                            box-shadow: 0 10px 20px rgba(0,0,0,0.1);
                            transition: 0.2s;
                        }
                        .edit-profile-btn:hover { transform: scale(1.05); }

                    </style>
                </head>
                <body>
                    <div class="bg-pattern"></div>
                    <div class="blur-layer"></div>

                    ${getSidebar('people', req.session.userEmail)}

                    <div class="main-content">
                        <div class="profile-header">
                            <div class="user-meta">
                                <div class="avatar-circle">${initial}</div>
                                <div class="user-details">
                                    <h1>${user.fullName || 'Member'}</h1>
                                    <span class="badge-premium">
                                        ${isPremium ? '✨ Premium Elite' : '📚 Starter Plan'}
                                    </span>
                                </div>
                            </div>
                            ${isOwnProfile ? `
                                <a href="/edit-profile" class="edit-profile-btn">
                                    <i class="fa-solid fa-user-gear me-2"></i> Edit Profile
                                </a>
                            ` : ''}
                        </div>

                        <div class="stats-row">
                            <div class="stat-card">
                                <div class="stat-val">${solvedArray.length}</div>
                                <div class="stat-lab">Problems Mastered</div>
                            </div>
                            <div class="stat-card">
                                <div class="stat-val">${bookmarkedArray.length}</div>
                                <div class="stat-lab">Saved for Review</div>
                            </div>
                            <div class="stat-card">
                                <div class="stat-val">${isPremium ? 'Pro' : 'Free'}</div>
                                <div class="stat-lab">Account Status</div>
                            </div>
                        </div>

                        <div class="info-grid">
                            <div class="card-panel">
                                <div class="card-title">
                                    <i class="fa-solid fa-id-card"></i>
                                    Professional Profile
                                </div>
                                <div class="data-row">
                                    <span class="data-label">Full Name</span>
                                    <span class="data-value">${user.fullName || '---'}</span>
                                </div>
                                <div class="data-row">
                                    <span class="data-label">Institution</span>
                                    <span class="data-value">${user.college || '---'}</span>
                                </div>
                                <div class="data-row">
                                    <span class="data-label">Current Year</span>
                                    <span class="data-value">${user.yearOfStudy || '---'}</span>
                                </div>
                            </div>

                            <div class="card-panel">
                                <div class="card-title">
                                    <i class="fa-solid fa-link"></i>
                                    Presence
                                </div>
                                <div class="social-stack">
                                    ${user.github ? `<a href="${user.github}" class="social-link-btn github"><i class="fa-brands fa-github"></i> GitHub</a>` : ''}
                                    ${user.linkedin ? `<a href="${user.linkedin}" class="social-link-btn linkedin"><i class="fa-brands fa-linkedin"></i> LinkedIn</a>` : ''}
                                    ${user.instagram ? `<a href="${user.instagram}" class="social-link-btn instagram"><i class="fa-brands fa-instagram"></i> Instagram</a>` : ''}
                                    ${!user.github && !user.linkedin && !user.instagram ? '<p style="color: #94a3b8; font-style: italic; font-size: 0.9rem;">No social connections found.</p>' : ''}
                                </div>
                            </div>
                        </div>
                    </div>
                </body>
            </html>`);
    });
});

app.get('/bookmarks', async (req, res) => {
    if (!req.session.userEmail) return res.redirect('/');

    const user = await User.findOne({ email: req.session.userEmail });
    const questions = await Question.find({ _id: { $in: user.bookmarkedQuestions } });

    res.send(`
            <!DOCTYPE html>
            <html lang="en">
                <head>
                    ${headLinks}
                    <style>
                        .bookmark-container { max-width: 900px; margin: 0 auto; }
                        .empty-state { text-align: center; padding: 80px 20px; opacity: 0.6; }
                        .empty-state i { font-size: 4rem; margin-bottom: 20px; display: block; }
                        
                        .bookmark-card {
                            display: flex; align-items: center; background: white;
                            border: 1px solid var(--border-color); border-radius: 12px;
                            padding: 16px; margin-bottom: 12px; transition: 0.2s;
                        }
                        .bookmark-card:hover { border-color: var(--primary-color); box-shadow: var(--shadow-sm); }
                        
                        .q-indicator { margin-right: 15px; font-size: 1.2rem; }
                        .q-info { flex-grow: 1; }
                        .q-title { font-weight: 600; color: var(--text-primary); text-decoration: none; margin-bottom: 4px; display: block; }
                        .q-tags { font-size: 0.8rem; color: var(--text-secondary); }
                        
                        .remove-btn { 
                            background: #fff1f2; color: #e11d48; border: none; 
                            width: 40px; height: 40px; border-radius: 10px; 
                            transition: 0.2s; cursor: pointer;
                        }
                        .remove-btn:hover { background: #e11d48; color: white; }
                        
                        body.dark-mode .bookmark-card { background: var(--bg-secondary); }
                        body.dark-mode .remove-btn { background: #4c1d24; color: #fb7185; }
                    </style>
                </head>
                <body>
                    ${getSidebar('bookmarks', req.session.userEmail)}
                    <div class="main-content">
                        <div class="bookmark-container">
                            <h2 class="fw-bold mb-4">Saved Questions</h2>
                            
                            <div id="bookmarkList">
                                ${questions.length === 0 ? `
                                    <div class="empty-state">
                                        <i class="fa-regular fa-bookmark"></i>
                                        <h3>No bookmarks yet</h3>
                                        <p>Questions you save while practicing will appear here.</p>
                                        <a href="/practice" class="btn btn-primary mt-3">Browse Problems</a>
                                    </div>
                                ` : questions.map(q => {
        const isSolved = user.solvedQuestions.includes(q._id.toString());
        return `
                                        <div class="bookmark-card" id="card-${q._id}">
                                            <div class="q-indicator">
                                                ${isSolved ? '<i class="fa-solid fa-circle-check text-success"></i>' : '<i class="fa-regular fa-circle text-muted"></i>'}
                                            </div>
                                            <div class="q-info">
                                                <a href="/problem/${q._id}" class="q-title">${q.title}</a>
                                                <div class="q-tags">
                                                    <span class="badge bg-light text-dark border me-1">${q.company}</span>
                                                    <span>${q.difficulty}</span>
                                                </div>
                                            </div>
                                            <button onclick="removeBookmark('${q._id}')" class="remove-btn" title="Remove Bookmark">
                                                <i class="fa-solid fa-trash-can"></i>
                                            </button>
                                        </div>`;
    }).join('')}
                            </div>
                        </div>
                    </div>
                    <script>
                        async function removeBookmark(id) {
                            if(!confirm('Remove this bookmark?')) return;
                            const res = await fetch('/bookmark/' + id, { method: 'POST' });
                            const data = await res.json();
                            if(data.success) {
                                const el = document.getElementById('card-' + id);
                                el.style.opacity = '0';
                                setTimeout(() => {
                                    el.remove();
                                    if(document.querySelectorAll('.bookmark-card').length === 0) location.reload();
                                }, 300);
                            }
                        }
                    </script>
                </body>
            </html>`);
});
// ==================== INTERACTION ROUTES ====================

app.post('/mark-solved/:id', async (req, res) => {
    if (!req.session.userEmail) return res.status(401).json({ error: "Unauthorized" });
    try {
        const user = await User.findOneAndUpdate(
            { email: req.session.userEmail },
            { $addToSet: { solvedQuestions: req.params.id } },
            { new: true }
        );
        res.json({ success: true, solvedCount: user.solvedQuestions.length });
    } catch (err) { res.status(500).json({ error: "Server Error" }); }
});

app.post('/bookmark/:id', async (req, res) => {
    if (!req.session.userEmail) return res.status(401).json({ success: false });

    try {
        const user = await User.findOne({ email: req.session.userEmail });
        const questionId = req.params.id;

        if (user.bookmarkedQuestions.includes(questionId)) {
            await User.findOneAndUpdate(
                { email: req.session.userEmail },
                { $pull: { bookmarkedQuestions: questionId } }
            );
        } else {
            await User.findOneAndUpdate(
                { email: req.session.userEmail },
                { $addToSet: { bookmarkedQuestions: questionId } }
            );
        }

        res.json({ success: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ success: false });
    }
});

// ==================== RAZORPAY ROUTES ====================

// ==================== OLD COMPANY LEVEL ROUTES (REMOVED) ====================
// Old routes removed - using new 4-level structure: /dashboard -> /company/:tag -> /company/:tag/:companyName -> /problem/:id

// Old route removed - use /company/:tag/:companyName instead
// Level 2: Date Page - Show all questions for a company on a specific date (DEPRECATED)
app.get('/company/:company/date/:date', async (req, res) => {
    // Redirect to dashboard - old route structure no longer used
    return res.redirect('/dashboard');
});

// ==================== START SERVER ====================
app.get('/register-page', (req, res) => {
    res.sendFile(path.join(__dirname, 'public/register.html'));
});
const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`🚀 Server running: http://localhost:${PORT}`));

