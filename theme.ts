import { createTheme } from "@mui/material/styles";
import tailwindConfig from "./tailwind.config";

const colors = tailwindConfig.theme.extend.colors;

const theme = createTheme({
  palette: {
    mode: "dark",
    primary: {
      main: colors.primary, // #ff962d
    },
    background: {
      default: colors.navy,
      paper: colors.secondary, // use secondary (#252F45) instead of card-bg for better contrast
    },
    text: {
      primary: "#ffffff",
      secondary: "#9ca3af", // gray-400
    },
    divider: colors.darkBlue, // #2d3e50
  },
  typography: {
    fontFamily: "inherit",
  },
  components: {
    MuiPaper: {
      styleOverrides: {
        root: {
          backgroundImage: "none",
        },
      },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          backgroundColor: colors.secondary,
          borderRadius: "12px",
          border: `1px solid ${colors.darkBlue}`,
          backgroundImage: "none",
          "@media (max-width: 599px)": {
            margin: 0,
            width: "100%",
            maxWidth: "100% !important",
            maxHeight: "90dvh",
            borderRadius: "18px 18px 0 0",
            borderBottom: "none",
            paddingTop: "14px",
            animation: "admin-sheet-up 0.22s ease-out",
            "&::before": {
              content: '""',
              position: "absolute",
              top: "6px",
              left: "50%",
              transform: "translateX(-50%)",
              width: "40px",
              height: "4px",
              borderRadius: "4px",
              backgroundColor: "rgba(255,255,255,0.25)",
            },
          },
        },
        container: {
          "@media (max-width: 599px)": { alignItems: "flex-end" },
        },
      },
    },
    MuiDialogTitle: {
      styleOverrides: {
        root: {
          borderBottom: `1px solid ${colors.darkBlue}`,
          padding: "16px 24px",
          color: colors.primary,
        },
      },
    },
    MuiDialogContent: {
      styleOverrides: {
        root: {
          padding: "24px",
          "@media (max-width: 599px)": { padding: "16px" },
        },
      },
    },
    MuiDialogActions: {
      styleOverrides: {
        root: {
          borderTop: `1px solid ${colors.darkBlue}`,
          padding: "16px 24px",
          "@media (max-width: 599px)": {
            position: "sticky",
            bottom: 0,
            zIndex: 1,
            backgroundColor: colors.secondary,
            padding: "12px 16px max(12px, env(safe-area-inset-bottom))",
            "& > .MuiButton-root": { flex: 1, minHeight: 44 },
          },
        },
      },
    },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          backgroundColor: colors.navy, // use navy for better contrast against secondary backgrounds
          "& .MuiOutlinedInput-notchedOutline": {
            borderColor: colors.darkBlue,
          },
          "&:hover .MuiOutlinedInput-notchedOutline": {
            borderColor: colors.secondary,
          },
          "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
            borderColor: colors.primary,
          },
        },
      },
    },
    MuiInputLabel: {
      styleOverrides: {
        root: {
          color: "#9ca3af",
          "&.Mui-focused": {
            color: colors.primary,
          },
        },
      },
    },
    MuiSelect: {
      styleOverrides: {
        icon: {
          color: "#9ca3af",
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          backgroundColor: colors.secondary,
          border: `1px solid ${colors.darkBlue}`,
        },
      },
    },
    MuiButton: {
      styleOverrides: {
        containedPrimary: {
          backgroundColor: colors.primary,
          color: "#ffffff",
          fontWeight: "bold",
          "&:hover": {
            backgroundColor: "#9333ea", // darker purple
          },
          "&:disabled": {
            backgroundColor: colors.secondary,
            color: "#64748b",
          },
        },
      },
    },
    MuiTableCell: {
      styleOverrides: {
        root: {
          borderBottom: `1px solid ${colors.darkBlue}`,
          borderRight: `1px solid ${colors.darkBlue}`,
          whiteSpace: "nowrap",
          "&:last-child": {
            borderRight: "none",
          },
        },
        head: {
          color: "#f8fafc",
          fontWeight: "bold",
          backgroundColor: "rgba(0, 0, 0, 0.2)",
        },
        body: {
          color: "#e2e8f0",
        },
      },
    },
    MuiTableRow: {
      styleOverrides: {
        root: {
          "&:hover": {
            backgroundColor: "rgba(255,255,255,0.02) !important",
          },
        },
      },
    },
    MuiTableContainer: {
      styleOverrides: {
        root: {
          backgroundColor: colors.secondary,
          borderRadius: "12px",
          border: `1px solid ${colors.darkBlue}`,
        },
      },
    },
    MuiDataGrid: {
      styleOverrides: {
        root: {
          color: "white",
          backgroundColor: "transparent",
          border: `1px solid ${colors.darkBlue}`,
        },
        cell: {
          color: "white",
        },
        columnHeaders: {
          backgroundColor: "rgba(0, 0, 0, 0.2)",
          color: "white",
        },
        footerContainer: {
          backgroundColor: "rgba(0, 0, 0, 0.2)",
          color: "white",
        },
      },
    },
  },
});

export default theme;
