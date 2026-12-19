import { mergeMessages } from "../../define";
import account from "./account";
import input from "./input";
import plugin from "./plugin";
import resource from "./resource";
import status from "./status";

/** Keys under the `errors.` prefix: friendly text for API and client errors. */
export default mergeMessages(status, plugin, account, resource, input);
