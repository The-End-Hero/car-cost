import { Segmented } from "antd";
import { useLocation, useNavigate } from "react-router-dom";

const CostViewSwitch = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const value = location.pathname.startsWith("/used")
    ? "used"
    : location.pathname.startsWith("/usage")
      ? "usage"
      : "new";

  return (
    <Segmented
      value={value}
      onChange={(next) => {
        if (next === "used") navigate("/used");
        else if (next === "usage") navigate("/usage");
        else navigate("/");
      }}
      options={[
        { label: "新车成本视角", value: "new" },
        { label: "低价二手车视角", value: "used" },
        { label: "纯使用成本", value: "usage" },
      ]}
    />
  );
};

export default CostViewSwitch;
