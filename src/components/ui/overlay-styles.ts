/**
 * @fileoverview The widths of Paper's dialogs and snackbars. On a phone they take the window less
 * Paper's margins; on a wide window Paper would stretch them across a desktop browser, so they
 * stop at Material's widest (560 for a basic dialog, 600 here for a snackbar) and are centred.
 */
import { useWindowDimensions, type ViewStyle } from 'react-native';

const DIALOG_MAX_WIDTH = 560;
/** Paper's Dialog keeps 26 on each side. */
const DIALOG_MARGINS = 2 * 26;
const SNACKBAR_MAX_WIDTH = 600;
/** Paper's Snackbar keeps 8 on each side. */
const SNACKBAR_MARGINS = 2 * 8;

/** For a Dialog's style. */
export function useDialogStyle(): ViewStyle {
  const { width } = useWindowDimensions();
  return { alignSelf: 'center', width: Math.min(width - DIALOG_MARGINS, DIALOG_MAX_WIDTH) };
}

/** For a Snackbar's style. */
export function useSnackbarStyle(): ViewStyle {
  const { width } = useWindowDimensions();
  return { alignSelf: 'center', width: Math.min(width - SNACKBAR_MARGINS, SNACKBAR_MAX_WIDTH) };
}
