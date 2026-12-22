"use client";

import React from "react";
import {
  FaShoppingCart,
  FaBox,
  FaUsers,
  FaDollarSign,
  FaChartLine,
  FaChartBar,
  FaStar,
  FaChartPie,
} from "react-icons/fa";
import {
  CircularProgress,
  Card,
  CardContent,
  Typography,
  List,
  ListItem,
  ListItemText,
  Select,
  MenuItem,
  FormControl,
} from "@mui/material";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  Legend,
} from "recharts";
import { useAnalytics } from "@/hooks/useAnalytics";

const Analytics = () => {
  const [dateRange, setDateRange] = React.useState("all_time");
  const { data, isLoading, error } = useAnalytics(dateRange);

  const analyticsData = data || {
    orders: null,
    products: null,
    customers: null,
    revenue: null,
    todaysIncome: null,
    monthlyIncome: null,
    lastMonthSamePeriodIncome: null,
    monthLabel: "",
    lastMonthLabel: "",
    weeklySales: [],
    monthlySales: [],
    topProducts: [],
    orderStatusCounts: null,
  };

  console.log("order status", analyticsData.orderStatusCounts);

  // Format order status data for the pie chart
  const formatOrderStatusData = (
    statusCounts: Array<{ _id: string; count: number }>
  ) => {
    if (!statusCounts) return [];

    return statusCounts.map((item) => ({
      name: item._id.charAt(0).toUpperCase() + item._id.slice(1),
      count: item.count,
    }));
  };

  // Get color based on order status
  const getStatusColor = (status: string) => {
    switch (status.toLowerCase()) {
      case "success":
        return "#10b981"; // green
      case "pending":
        return "#f59e0b"; // yellow
      case "failed":
        return "#ef4444"; // red
      default:
        return "#8884d8"; // default purple
    }
  };

  // Format weekly sales data for chart
  const formatWeeklySales = () => {
    return analyticsData.weeklySales.map((item) => ({
      name: new Date(item._id).toLocaleDateString("en-US", {
        weekday: "short",
      }),
      sales: item.total,
      orders: item.count,
    }));
  };

  // Format monthly sales data for chart
  const formatMonthlySales = () => {
    return analyticsData.monthlySales.map((item) => ({
      name: item._id,
      sales: item.total,
      orders: item.count,
    }));
  };

  return (
    <div className="md:pl-72 md:py-6 md:px-6 px-4 min-h-screen text-white">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-6 gap-4">
        <h1 className="text-2xl font-bold text-gray-100">
          Analytics Dashboard
        </h1>
        <FormControl variant="outlined" size="small" sx={{ minWidth: 200, bgcolor: '#1f2937', borderRadius: 1 }}>
          <Select
            value={dateRange}
            onChange={(e) => setDateRange(e.target.value)}
            sx={{ color: 'white', '.MuiOutlinedInput-notchedOutline': { borderColor: '#4b5563' }, '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#9ca3af' }, '.MuiSvgIcon-root': { color: 'white' } }}
          >
            <MenuItem value="all_time">All Time</MenuItem>
            <MenuItem value="today">Today</MenuItem>
            <MenuItem value="yesterday">Yesterday</MenuItem>
            <MenuItem value="this_week">This Week</MenuItem>
            <MenuItem value="this_month">This Month</MenuItem>
            <MenuItem value="last_month">Last Month</MenuItem>
          </Select>
        </FormControl>
      </div>

      {/* Overview Section */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-6">
        <MetricCard
          icon={<FaShoppingCart size={24} />}
          title="Orders"
          value={analyticsData.orders}
          color="bg-blue-500"
        />
        <MetricCard
          icon={<FaBox size={24} />}
          title="Products"
          value={analyticsData.products}
          color="bg-yellow-500"
        />
        <MetricCard
          icon={<FaUsers size={24} />}
          title="Customers"
          value={analyticsData.customers}
          color="bg-green-500"
        />
        <MetricCard
          icon={<FaDollarSign size={24} />}
          title="Total Sales"
          value={analyticsData.revenue}
          color="bg-indigo-500"
          isCurrency
        />
      </div>

      {/* Income Section */}
      <div className="grid grid-cols-2 gap-3 md:gap-6 mt-3 md:mt-6">
        <MetricCard
          icon={<FaChartLine size={24} />}
          title="Today's Income"
          value={analyticsData.todaysIncome}
          color="bg-purple-500"
          isCurrency
          subtitle="Today · Cambodia time"
        />
        <MetricCard
          icon={<FaChartBar size={24} />}
          title={analyticsData.monthLabel ? `This Month (${analyticsData.monthLabel})` : "This Month"}
          value={analyticsData.monthlyIncome}
          color="bg-pink-500"
          isCurrency
          subtitle={monthChangeLabel(
            analyticsData.monthlyIncome,
            analyticsData.lastMonthSamePeriodIncome,
            analyticsData.lastMonthLabel,
          )}
        />
      </div>

      {/* Order Status Distribution Section */}
      <div className="mt-6">
        <Card className="p-4 rounded-lg">
          <CardContent>
            <Typography
              variant="h6"
              className="text-gray-300 mb-4 flex items-center"
            >
              <FaChartPie className="mr-2" /> Order Status Distribution
            </Typography>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={formatOrderStatusData(
                      analyticsData.orderStatusCounts
                    )}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    outerRadius={80}
                    fill="#8884d8"
                    dataKey="count"
                    nameKey="name"
                    label={({ name, percent }) =>
                      `${name}: ${(percent * 100).toFixed(0)}%`
                    }
                  >
                    {formatOrderStatusData(analyticsData.orderStatusCounts).map(
                      (entry, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={getStatusColor(entry.name)}
                        />
                      )
                    )}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#a4b3c7",
                      borderColor: "#4b5563",
                      borderRadius: "0.5rem",
                      padding: "0.5rem",
                      color: "#9ca3af",
                    }}
                    formatter={(value, name) => [`${value} orders`, name]}
                  />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 md:gap-6 mt-3 md:mt-6">
        <Card className="p-4 rounded-lg">
          <CardContent>
            <Typography
              variant="h6"
              className="text-gray-300 mb-4 flex items-center"
            >
              <FaChartLine className="mr-2" /> Weekly Sales
            </Typography>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={formatWeeklySales()}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#4b5563" />
                  <XAxis dataKey="name" stroke="#9ca3af" />
                  <YAxis stroke="#9ca3af" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1f2937",
                      borderColor: "#4b5563",
                    }}
                  />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="sales"
                    stroke="#8884d8"
                    strokeWidth={2}
                    name="Sales ($)"
                  />
                  <Line
                    type="monotone"
                    dataKey="orders"
                    stroke="#82ca9d"
                    strokeWidth={2}
                    name="Orders"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        <Card className="p-4 rounded-lg">
          <CardContent>
            <Typography
              variant="h6"
              className="text-gray-300 mb-4 flex items-center"
            >
              <FaChartBar className="mr-2" /> Monthly Sales Trend
            </Typography>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={formatMonthlySales()}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#4b5563" />
                  <XAxis dataKey="name" stroke="#9ca3af" />
                  <YAxis stroke="#9ca3af" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#1f2937",
                      borderColor: "#4b5563",
                    }}
                  />
                  <Legend />
                  <Bar
                    dataKey="sales"
                    fill="#8884d8"
                    name="Sales ($)"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Top Products Section */}
      <div className="mt-6">
        <Card className="p-4 rounded-lg">
          <CardContent>
            <Typography
              variant="h6"
              className="text-gray-300 mb-4 flex items-center"
            >
              <FaStar className="mr-2" /> Top Performing Products
            </Typography>
            <List className="divide-y divide-gray-700">
              {analyticsData.topProducts.map((product, index) => (
                <ListItem key={index} className="hover:bg-darkBlue rounded transition-colors">
                  <ListItemText
                    primary={product.productDetails.name}
                    secondary={`$${product.totalSales.toFixed(2)} • ${product.count
                      } orders`}
                    primaryTypographyProps={{ className: "text-gray-200" }}
                    secondaryTypographyProps={{ className: "text-gray-400" }}
                  />
                </ListItem>
              ))}
              {analyticsData.topProducts.length === 0 && (
                <ListItem>
                  <ListItemText
                    primary="No product data available"
                    primaryTypographyProps={{ className: "text-gray-400" }}
                  />
                </ListItem>
              )}
            </List>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

// Reusable metric card component
/** "+12% vs Nov (same days)" — compares this month so far with the same days last month. */
const monthChangeLabel = (thisMonth: number | null, lastMonth: number | null, lastLabel?: string) => {
  if (thisMonth === null || lastMonth === null) return undefined;
  const vs = `vs ${lastLabel || "last month"} (same days)`;
  if (!lastMonth) return thisMonth ? `New sales ${vs}` : `No sales yet`;
  const pct = ((thisMonth - lastMonth) / lastMonth) * 100;
  return `${pct >= 0 ? "▲" : "▼"} ${Math.abs(pct).toFixed(0)}% ${vs}`;
};

const MetricCard = ({
  icon,
  title,
  value,
  color,
  isCurrency = false,
  subtitle,
}: {
  icon: React.ReactNode;
  title: string;
  value: number | null;
  color: string;
  isCurrency?: boolean;
  subtitle?: string;
}) => {
  const formatted =
    value === null
      ? null
      : isCurrency
        ? value.toLocaleString("en-US", { style: "currency", currency: "USD" })
        : value.toLocaleString("en-US");
  return (
    <Card className="rounded-xl h-full">
      <CardContent className="!p-3 md:!p-5 h-full flex items-center gap-3 md:gap-4">
        <div
          className={`${color} shrink-0 w-9 h-9 md:w-12 md:h-12 rounded-lg flex items-center justify-center text-white shadow-sm [&>svg]:w-4 [&>svg]:h-4 md:[&>svg]:w-6 md:[&>svg]:h-6`}
        >
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] md:text-sm font-medium text-gray-400 leading-tight truncate">{title}</p>
          {formatted === null ? (
            <CircularProgress size={18} className="mt-1" />
          ) : (
            <p
              title={formatted}
              className="mt-0.5 text-base md:text-3xl font-bold text-gray-100 leading-tight tabular-nums truncate"
            >
              {formatted}
            </p>
          )}
          {subtitle && (
            <p className="mt-0.5 text-[10px] md:text-xs text-gray-500 leading-tight truncate" title={subtitle}>
              {subtitle}
            </p>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default Analytics;
