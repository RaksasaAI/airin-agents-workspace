import { mergeMessages } from "../../define";
import chat from "./chat";
import profiles from "./profiles";
import profiles2 from "./profiles2";

/** Keys under the `workspace.` prefix: chat page and agent profile pages. */
export default mergeMessages(chat, profiles, profiles2);
