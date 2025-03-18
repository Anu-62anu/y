"use client";

import Iframe from './Iframe';

const MyPage: React.FC = () => {
  return (
    <div>
      <h1>My Page with Iframe</h1>
      <Iframe src="https://lookerdev.northwell.edu/embed/dashboards/xW5kIU9MSFOOkpdOt5Wj65?Item+ID=&Item+Descr=&Vendor+ID=&Vendor+Name=&Category=&Item+Family=&Mfg+ID=&Item+Group=&Price+Effective+Date=12+month&Item+Status=" width="800" height="600" title="Example Website" />
    </div>
  );
};

export default MyPage;