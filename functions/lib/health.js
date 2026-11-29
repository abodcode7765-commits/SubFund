"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.detailedHealthCheck = exports.healthCheck = void 0;
const functions = __importStar(require("firebase-functions"));
const admin = __importStar(require("firebase-admin"));
if (!admin.apps.length) {
    admin.initializeApp();
}
// ============================================================
// Health Check - For uptime monitoring (no auth required)
// ============================================================
exports.healthCheck = functions.https.onRequest(async (req, res) => {
    const startTime = Date.now();
    const checks = {};
    let overallStatus = 'healthy';
    try {
        // Check Firestore connectivity
        const firestoreStart = Date.now();
        await admin.firestore().collection('fund_settings').limit(1).get();
        checks.firestore = `ok (${Date.now() - firestoreStart}ms)`;
    }
    catch (error) {
        checks.firestore = `failed: ${error instanceof Error ? error.message : 'unknown'}`;
        overallStatus = 'unhealthy';
    }
    try {
        // Check Auth connectivity
        const authStart = Date.now();
        await admin.auth().listUsers(1);
        checks.auth = `ok (${Date.now() - authStart}ms)`;
    }
    catch (error) {
        checks.auth = `failed: ${error instanceof Error ? error.message : 'unknown'}`;
        overallStatus = 'unhealthy';
    }
    // Check if we're in emulator mode
    checks.environment = process.env.FUNCTIONS_EMULATOR === 'true' ? 'emulator' : 'production';
    const response = {
        status: overallStatus,
        timestamp: new Date().toISOString(),
        latency_ms: Date.now() - startTime,
        checks,
        version: process.env.npm_package_version || '1.0.0',
    };
    const statusCode = overallStatus === 'healthy' ? 200 : 503;
    res.status(statusCode).json(response);
});
// ============================================================
// Detailed Health Check - For internal monitoring (auth required)
// ============================================================
exports.detailedHealthCheck = functions.https.onCall(async (data, context) => {
    // Require authentication
    if (!context.auth) {
        throw new functions.https.HttpsError('unauthenticated', 'Authentication required');
    }
    // Only allow Fund Manager
    if (context.auth.token.role !== 'مدير الصندوق') {
        throw new functions.https.HttpsError('permission-denied', 'Fund Manager only');
    }
    const startTime = Date.now();
    const checks = {};
    let overallStatus = 'healthy';
    try {
        // Firestore detailed check
        const fsStart = Date.now();
        const settingsDoc = await admin.firestore().collection('fund_settings').doc('config').get();
        checks.firestore = {
            status: 'ok',
            latency_ms: Date.now() - fsStart,
            settings_exists: settingsDoc.exists,
        };
    }
    catch (error) {
        checks.firestore = { status: 'failed', error: error instanceof Error ? error.message : 'unknown' };
        overallStatus = 'unhealthy';
    }
    try {
        // Auth detailed check
        const authStart = Date.now();
        const users = await admin.auth().listUsers(5);
        checks.auth = {
            status: 'ok',
            latency_ms: Date.now() - authStart,
            total_users_estimate: users.users.length,
        };
    }
    catch (error) {
        checks.auth = { status: 'failed', error: error instanceof Error ? error.message : 'unknown' };
        overallStatus = 'unhealthy';
    }
    try {
        // Collections check
        const collections = [
            'system_users', 'members', 'groups', 'subscriptions',
            'payments', 'expenses', 'qittat', 'marriage_aids', 'cash_transactions',
        ];
        const collectionStats = {};
        for (const coll of collections) {
            try {
                const snap = await admin.firestore().collection(coll).limit(1).get();
                collectionStats[coll] = { accessible: true, sample_count: snap.size };
            }
            catch (e) {
                collectionStats[coll] = { accessible: false, error: e instanceof Error ? e.message : 'unknown' };
            }
        }
        checks.collections = collectionStats;
    }
    catch (error) {
        checks.collections = { error: error instanceof Error ? error.message : 'unknown' };
    }
    // Memory usage
    const memUsage = process.memoryUsage();
    checks.memory = {
        rss_mb: Math.round(memUsage.rss / 1024 / 1024),
        heap_used_mb: Math.round(memUsage.heapUsed / 1024 / 1024),
        heap_total_mb: Math.round(memUsage.heapTotal / 1024 / 1024),
    };
    return {
        status: overallStatus,
        timestamp: new Date().toISOString(),
        latency_ms: Date.now() - startTime,
        checks,
        uptime_seconds: Math.floor(process.uptime()),
    };
});
//# sourceMappingURL=health.js.map