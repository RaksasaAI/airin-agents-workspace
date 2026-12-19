import { mergeMessages } from "../../define";
import account from "./account";
import content from "./content";
import input from "./input";
import plugin from "./plugin";
import provider from "./provider";
import resource from "./resource";
import setup from "./setup";
import status from "./status";

/** Keys under the `errors.` prefix: friendly text for API and client errors. */
export default mergeMessages(
  status,
  plugin,
  account,
  resource,
  input,
  provider,
  setup,
  content
);
