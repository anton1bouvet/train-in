import { useState } from "react";

interface Props {
    items: string[];
    heading: string;
    onSelectItem: (item: string) => void;
}   

function ListGroup({ items, heading,onSelectItem }: Props)  {
   
    const [selectedIndex, setSelectedIndex] = useState(-1);

    const handleClick = (index: number) => {
        setSelectedIndex(index);    
        onSelectItem(items[index]); 
    };

    const getMessage = (message: string) => {
        if (items.length === 0) {
            return <p>{message}</p>;
        }
    };


    return (
        <>
            <h1>{heading}</h1>
            {items.length === 0 && getMessage('No items found')}
            <ul className="list-group">
                {items.map((item, index) => (
                    <li
                        className={selectedIndex === index ? 'list-group-item active' : 'list-group-item'}
                        key={item}
                        onClick={() => handleClick(index)}
                    >
                        {item}
                    </li>
                ))}
            </ul>
        </>
    );
}
export default ListGroup;