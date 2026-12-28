import { Segmented } from "antd";
import { useLocation, useNavigate } from "react-router-dom";

const CostViewSwitch = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const value = location.pathname.startsWith("/used") ? "used" : "new";

  return (
    <Segmented
      value={value}
      onChange={(next) => navigate(next === "used" ? "/used" : "/")}
      options={[
        { label: "新车成本视角", value: "new" },
        { label: "低价二手车视角", value: "used" },
      ]}
    />
  );
};

export default CostViewSwitch;
