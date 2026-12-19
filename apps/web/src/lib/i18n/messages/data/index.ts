import { mergeMessages } from "../../define";
import chat from "./chat";
import errors from "./errors";
import nav from "./nav";
import settings from "./settings";

/** Keys under the `data.` prefix. */
export default mergeMessages(chat, settings, nav, errors);
