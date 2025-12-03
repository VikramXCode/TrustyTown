// History sharing feature removed. This placeholder remains to avoid import errors if older code references it.
export const updateHistoryPermission = async (_req, res) => {
  return res.status(410).json({
    success: false,
    message: 'History sharing has been discontinued.',
  });
};
