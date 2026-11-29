import * as functions from "firebase-functions";
export declare const login: functions.HttpsFunction & functions.Runnable<any>;
export declare const logout: functions.HttpsFunction & functions.Runnable<any>;
export declare const validateSession: functions.HttpsFunction & functions.Runnable<any>;
export declare const refreshSession: functions.HttpsFunction & functions.Runnable<any>;
export declare const changePassword: functions.HttpsFunction & functions.Runnable<any>;
export declare const createSystemUser: functions.HttpsFunction & functions.Runnable<any>;
export declare const updateSystemUser: functions.HttpsFunction & functions.Runnable<any>;
export declare const disableSystemUser: functions.HttpsFunction & functions.Runnable<any>;
export declare const createCustomToken: functions.HttpsFunction & functions.Runnable<any>;
export declare const migratePasswordsToPBKDF2: functions.HttpsFunction & functions.Runnable<any>;
//# sourceMappingURL=auth.d.ts.map