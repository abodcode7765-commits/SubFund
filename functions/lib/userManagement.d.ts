import * as functions from "firebase-functions";
export declare const createSystemUser: functions.HttpsFunction & functions.Runnable<any>;
export declare const updateSystemUser: functions.HttpsFunction & functions.Runnable<any>;
export declare const disableSystemUser: functions.HttpsFunction & functions.Runnable<any>;
export declare const bootstrapFirstAdmin: functions.HttpsFunction & functions.Runnable<any>;
export declare const syncCustomClaims: functions.CloudFunction<functions.Change<functions.firestore.DocumentSnapshot>>;
//# sourceMappingURL=userManagement.d.ts.map