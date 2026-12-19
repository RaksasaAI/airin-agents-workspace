import { mergeMessages } from "../../define";
import ai from "./ai";
import artifacts from "./artifacts";
import artifacts2 from "./artifacts2";
import composer from "./composer";
import composer2 from "./composer2";
import messages from "./messages";
import messages2 from "./messages2";

/** Keys under the `chat.` prefix, split by feature so each file stays small. */
export default mergeMessages(
  ai,
  artifacts,
  artifacts2,
  composer,
  composer2,
  messages,
  messages2
);
